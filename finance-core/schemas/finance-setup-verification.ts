import {reconcileFinanceInventory} from './finance-inventory-schema.ts';
// Budget integrity is diagnostic, not authorization to approve budgets or a
// gate that prevents an otherwise valid source refresh. Category-only plans
// remain supported; detailed plans require an explicit state for each row.
export function verifyBudgetIntegrity(projection:any,policy:any){
 const normalized=(v:unknown)=>String(v??'').trim().toLocaleLowerCase('en-US');
 const approved=(policy?.approvedBudgets||[]).filter((b:any)=>b.status==='approved'),proposal=policy?.budgetProposal?.status==='proposed'&&(projection?.approvedBudgets?.size||0)===0?policy?.budgetProposal?.categoryBudgets||[]:[];
 const duplicateKeys=(rows:any[],key:(r:any)=>string)=>{const seen=new Set<string>(),dupe=new Set<string>();for(const r of rows){const k=key(r);if(seen.has(k))dupe.add(k);seen.add(k);}return [...dupe];};
 const budgetKey=(b:any)=>JSON.stringify([b.category,normalized(b.subcategory)]);
 const orphanBudgetComponents=[...approved.filter((b:any)=>b.subcategory&&!approved.some((p:any)=>p.category===b.category&&!p.subcategory&&Number.isFinite(p.annualCents))&&!projection?.approvedBudgets?.has(b.category)).map((b:any)=>({status:'approved',category:b.category,subcategory:b.subcategory})),...proposal.filter((b:any)=>b.subcategory&&!proposal.some((p:any)=>p.category===b.category&&!p.subcategory&&Number.isFinite(p.annualCents))).map((b:any)=>({status:'proposed',category:b.category,subcategory:b.subcategory}))];
 const duplicateBudgetKeys=[...new Set([...duplicateKeys(approved,budgetKey),...duplicateKeys(proposal,budgetKey)])];
 const groups=policy?.reportingSubcategoryGroups||policy?.budgetProposal?.subcategoryGroups||[];
 const duplicateGroupNames=duplicateKeys(groups,(g:any)=>JSON.stringify([g.category,normalized(g.name)]));
 // Multiple spellings/case variants within the same destination are intentional aliases.
 const destinations=new Map<string,Set<string>>();
 for(const g of groups)for(const source of g.sourceSubcategories||[]){const key=JSON.stringify([g.category,normalized(source)]);if(!destinations.has(key))destinations.set(key,new Set());destinations.get(key)!.add(normalized(g.name));}
 const duplicateGroupSources=[...destinations].filter(([,names])=>names.size>1).map(([key])=>key);
 const rows=(projection?.categories||[]).map((c:any)=>{
  const components=(projection?.approvedBudgets?.has(c.id)?approved:proposal).filter((b:any)=>b.category===c.id&&b.subcategory);
  const detailed=components.length>0,subs=(c.subcategories||[]).map((s:any)=>({name:s.name,annualBudgetCents:Number.isFinite(s.annualBudget)?s.annualBudget:null,spend12Cents:Number.isFinite(s.spend12)?s.spend12:null}));
  const componentTotalCents=subs.filter((s:any)=>s.annualBudgetCents!==null).reduce((sum:number,s:any)=>sum+s.annualBudgetCents,0);
  return {category:c.id,mode:detailed?'detailed':Number.isFinite(c.annualBudget)?'category_only':'unbudgeted',parentAnnualCents:Number.isFinite(c.annualBudget)?c.annualBudget:null,componentTotalCents,componentMismatch:detailed&&(!Number.isFinite(c.annualBudget)||componentTotalCents!==c.annualBudget),unbudgetedSubcategories:subs.filter((s:any)=>s.annualBudgetCents===null).map((s:any)=>s.name),subcategories:subs};
 });
 const warnings:string[]=[];
 if(orphanBudgetComponents.length)warnings.push('Detailed budget components lack a parent category amount; review the plan without inventing a parent total.');
 if(duplicateBudgetKeys.length)warnings.push('Duplicate canonical budget keys; review and consolidate without adding allowances.');
 if(duplicateGroupNames.length||duplicateGroupSources.length)warnings.push('Overlapping reporting groups; review ambiguous canonical labels.');
 if(rows.some((r:any)=>r.componentMismatch))warnings.push('Detailed subcategory budgets do not reconcile with their parent category.');
 if(rows.some((r:any)=>r.mode==='detailed'&&r.unbudgetedSubcategories.length))warnings.push('Detailed budget plan contains displayed subcategories without an approved or proposed amount. Explicit zero is valid; unknown amounts must stay unavailable.');
 return {ok:warnings.length===0,rows,orphanBudgetComponents,duplicateBudgetKeys,duplicateGroupNames,duplicateGroupSources,warnings};
}
// Inventory completeness and truthful presentation are separate checks. Unknown
// values may pass when each affected metric is explicitly incomplete.
export function verifyFinanceSetupState(snapshot:any,policy:any,portfolio:any,projection:any,familyCoverage:any){
 const inventory=reconcileFinanceInventory(snapshot,policy),issues:string[]=[],warnings:string[]=[];
 if(!portfolio?.available)issues.push('Portfolio presentation is unavailable.');
 if(!familyCoverage?.ok)issues.push('Portfolio hierarchy must preserve every class exactly once, group recognized broad siblings, justify additional families, and reconcile dollars, percentages and targets.');
 if(portfolio?.composition?.scope==='all_assets'&&portfolio?.allocationAvailable&&portfolio.denominator!==portfolio.metrics?.totalAssets)issues.push('All-assets composition must reconcile to positive assets, including selected manual assets, with liabilities separate.');
 if(!portfolio?.allocationAvailable)warnings.push('Complete asset composition is unavailable; review missing values and reconciliation without presenting a partial total as complete.');
 const targetComparison=portfolio?.targetComparison;
 if(portfolio?.composition?.targetsCompatible===false){
  if(!targetComparison||!['all_assets','investments_and_cash'].includes(targetComparison.scope)||targetComparison.scope!==portfolio.composition.targetScope)issues.push('Portfolio targets need a valid explicit comparison scope; saved weights have not been rescaled.');
  else {if(!targetComparison.familyCoverage?.ok)issues.push('Target-scope comparison hierarchy or totals do not reconcile.');if(!targetComparison.allocationAvailable)warnings.push('Target-scope actual allocation is unavailable; unknown values are preserved.');}
 }
 const availability=portfolio?.metricAvailability||{};
 for(const key of ['totalAssets','totalLiabilities','netWorth','liquidNetWorth']){
  const a=availability[key],value=portfolio?.metrics?.[key];
  if(!a||a.complete!==Number.isFinite(value)||!Number.isInteger(a.missingCount)||a.missingCount<0)issues.push('Portfolio metric availability is inconsistent.');
  if(a&&!a.complete)warnings.push(key+' is incomplete; its known subtotal is not a complete total.');
 }
 const m=portfolio?.metrics;if(m&&[m.totalAssets,m.totalLiabilities,m.netWorth].every(Number.isFinite)&&m.totalAssets-m.totalLiabilities!==m.netWorth)issues.push('Asset/liability/net-worth totals do not reconcile.');
 if(portfolio?.netTableTotal!==null&&portfolio?.metrics?.netWorth===null)issues.push('A complete holdings table cannot substitute for an unknown account balance.');
 const manual=snapshot?.portfolio?.manualBalances||[],selected=new Set(policy?.portfolioReporting?.netWorth?.manualBalanceIds||[]);
 const evidence=manual.filter((r:any)=>selected.has(r.id)).map((r:any)=>({id:r.id,status:r.status,amountAvailable:Number.isFinite(r.value)&&r.status!=='unverified',valuationDateKnown:!!r.valuationDate}));
 if(evidence.some((r:any)=>!r.valuationDateKnown))warnings.push('Some selected manual valuation dates are unknown. This does not invalidate a separately documented or estimated amount.');
 if(evidence.some((r:any)=>r.status==='unverified'&&Number.isFinite(manual.find((x:any)=>x.id===r.id)?.value)))warnings.push('Review unverified manual amounts against evidence. Lack of a valuation date or bank connection alone does not make a documented amount unverified.');
 let comparison=null;
 if(projection?.planIsProposed){
  const scope=policy?.budgetProposal?.comparisonScope;
  if(!scope)issues.push('A proposed budget requires an explicit comparisonScope matching its estimation basis.');
  else{
   const keys=new Set((snapshot.transactions||[]).flatMap((t:any)=>[t.id]));
   if(scope.excludedSourceKeys.some((key:string)=>!keys.has(key)))issues.push('Budget comparison exclusions reference unknown source transactions.');
   const parts=projection.parts||[],included=projection.budgetComparison?.parts||[],excluded=projection.budgetComparison?.excludedParts||[],sum=(rows:any[])=>rows.reduce((n,r)=>n+r.amountCents,0);
   if(parts.length!==included.length+excluded.length||sum(parts)!==sum(included)+sum(excluded))issues.push('Budget comparison scope does not reconcile to complete actual spending.');
   comparison={basis:scope.basis,excludeUnresolvedTaxes:scope.excludeUnresolvedTaxes,excludedSourceKeyCount:scope.excludedSourceKeys.length,excludedAllocationCount:excluded.length,reconciles:parts.length===included.length+excluded.length&&sum(parts)===sum(included)+sum(excluded)};
  }
 }
 const budgetIntegrity=verifyBudgetIntegrity(projection,policy);warnings.push(...budgetIntegrity.warnings);
 if(portfolio?.availableCashReconciliation?.issues?.length)warnings.push('Verified-cash reconciliation could not be applied to one or more accounts; review source evidence before counting additional cash.');
 return {...inventory,ok:inventory.ok&&issues.length===0,issues:[...inventory.issues,...issues],verificationScope:['source_inventory','manual_inclusion','portfolio_family_coverage','component_metric_availability','amount_evidence_vs_freshness','budget_comparison_scope','budget_integrity_diagnostic'],inventoryOk:inventory.ok,presentationOk:issues.length===0,familyCoverage,composition:portfolio?.composition||null,targetComparison:targetComparison?{scope:targetComparison.scope,label:targetComparison.label,denominator:targetComparison.denominator,allocationAvailable:targetComparison.allocationAvailable,familyCoverage:targetComparison.familyCoverage}:null,metricAvailability:availability,manualEvidence:evidence,budgetComparison:comparison,budgetIntegrity,warnings};
}
