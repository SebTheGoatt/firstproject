"""Compare the app's tax engine with PolicyEngine US (pip install policyengine-us).
  node gen.js 2026 f 1 && python compare.py 2026 1
Known differences, lined up on purpose: PolicyEngine keeps deducted tips in the 20% business deduction (the law, section
199A(c)(4)(D), takes them out, and the app follows the law), and it reports additional Medicare tax outside income_tax.
"""
import json,sys,numpy as np
from policyengine_us import Simulation
Y=int(sys.argv[1]);H=json.load(open(f'/tmp/hh{Y}{sys.argv[2]}.json'))
ppl={};tu={};fam={};spm={};hh={};mu={}
A={'under25':22,'25':40,'50':55,'65':70}
for i,h in enumerate(H):
    s,x=h['s'],h['x'];J=s['status']=='mfj';m=[]
    def P(n,**k): ppl[f'{n}{i}']={a:{Y:b} for a,b in k.items()};m.append(f'{n}{i}')
    P('a',age=A[s['age']],employment_income=s['w2'],self_employment_income=x['profit'],tip_income=max(0,min(x['tips'],x['profit']-h['R']['half']-h['R']['healthDed'])) if not J else max(0,h['tcap']),tip_income_deduction_occupation_requirement_met=True,fsla_overtime_premium=s['ot'],is_blind=s['blind'],qualified_tuition_expenses=s.get('aotc',0)+s.get('llc',0),is_eligible_for_american_opportunity_credit=bool(s.get('aotc')),is_eligible_for_lifetime_learning_credit=bool(s.get('llc')),roth_ira_contributions=s['ret'],military_retirement_pay=s['milRet'],
      self_employed_health_insurance_premiums=x['health'],unemployment_compensation=s['unemp'],social_security_retirement=s['ss'],taxable_private_pension_income=s['pension'],taxable_interest_income=s['int'],long_term_capital_gains=s['ltg'],
      student_loan_interest=s['sli'],charitable_cash_donations=s['char'],deductible_mortgage_interest=s['mort'],real_estate_taxes=s['salt'])
    if J: P('b',age=A[s['spAge']],employment_income=s['w2sp'],self_employment_income=s['spSE'])
    for k in range(s['kids']): P(f'k{k}_',age=6,is_tax_unit_dependent=True)
    st={'single':'SINGLE','mfj':'JOINT','hoh':'HEAD_OF_HOUSEHOLD','mfs':'SEPARATE'}[s['status']]
    tu[f't{i}']={'members':m,'filing_status':{Y:st},'tax_unit_childcare_expenses':{Y:s['care']},'state_and_local_sales_or_income_tax':{Y:0},'cohabitating_spouses':{Y:True},'health_savings_account_ald':{Y:s['hsa']},'tax_unit_qualified_passenger_vehicle_loan_interest':{Y:x['carInt']},'takes_up_eitc':{Y:True}}
    if s['careKids']: tu[f't{i}']['count_cdcc_eligible']={Y:s['careKids']}
    fam[f'f{i}']={'members':m};spm[f's{i}']={'members':m};hh[f'h{i}']={'members':m,'state_code':{Y:'TX'}}
    mu[f'm{i}']={'members':m[:2] if J else m[:1]}
    for j,k in enumerate(m[2 if J else 1:]): mu[f'mk{i}_{j}']={'members':[k]}
import inspect
sim0=Simulation(situation={'people':{'z':{'age':{Y:40}}},'households':{'h':{'members':['z'],'state_code':{Y:'TX'}}}})
V=sim0.tax_benefit_system.variables
bad=set(k for p in ppl.values() for k in p if k not in V)|set(k for t in tu.values() for k in t if k not in V and k!='members')
print('unknown vars',bad)
for p in ppl.values():
    for b in bad:p.pop(b,None)
for t in tu.values():
    for b in bad:t.pop(b,None)
sim=Simulation(situation=dict(people=ppl,tax_units=tu,families=fam,spm_units=spm,households=hh,marital_units=mu))
C=lambda v:np.array(sim.calculate(v,Y,map_to='tax_unit')) 
names=dict(agi='adjusted_gross_income',ti='taxable_income',inc='income_tax_before_credits',eic='eitc',actc='refundable_ctc',ctcN='non_refundable_ctc',care='cdcc',tipsDed='tip_income_deduction',qbiDed='qualified_business_income_deduction',ded='',senDed='additional_senior_deduction',tss='taxable_social_security',sli='student_loan_interest_ald',healthDed='self_employed_health_insurance_ald',addl='additional_medicare_tax',niit='net_investment_income_tax',se='self_employment_tax',half='self_employment_tax_ald',otDed='overtime_income_deduction',carDed='auto_loan_interest_deduction',charDed='charitable_deduction_for_non_itemizers',saver='savers_credit',aotcR='refundable_american_opportunity_credit',itax='income_tax')
D={k:C(v) for k,v in names.items() if v}
tot=[]
for k,a in D.items():
    if k=='itax':continue
    b=np.array([h['R'][k] for h in H]);d=np.abs(a-b);bad=np.where((d>2)&(k not in('qbiDed','ctcN','charDed') or d>1e9))[0];print(f'{k:10} off by >$2: {len(bad):3}',[(int(i),round(float(a[i])),round(float(b[i]))) for i in bad[:6]])
fed=D['itax']+D['se']+D['addl'];mine=np.array([h['R']['fed'] for h in H]);d=fed-mine
bad=np.where(np.abs(d)>5)[0];print('TOTAL households',len(H),'match within $5:',len(H)-len(bad));
for i in bad[:14]:print(i,round(float(fed[i])),round(float(mine[i])),{k:v for k,v in H[i]['s'].items() if v},H[i]['x'])
