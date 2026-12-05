
/* Report book, experiment 17 (pp. 35–36); textbook, experiment 2.6 (pp. 97–101). */
'use strict';
const Kelvin = (() => {
  const ranges = [
    ['10–100',10,100], ['1–10',1,100], ['0.1–1',0.1,100],
    ['0.01–0.1',0.01,100], ['0.001–0.01',0.001,100],
    ['0.0001–0.001',0.001,1000], ['0.00001–0.0001',0.001,10000]
  ];
  const bridgeCols = [
    {key:'RN',label:'标准电阻 Rₙ',unit:'Ω'},{key:'R1',label:'倍率臂 R₁＝R₂',unit:'Ω'},
    {key:'forward',label:'正接 R外',unit:'Ω'},{key:'reverse',label:'反接 R外',unit:'Ω'}
  ];
  function lengths(rows) {
    if(rows.length!==2 || ![400,200].every(l=>rows.some(r=>Number(r[0])===l))){
      throw new Error('实表 17.1 需要 400 mm 和 200 mm 各一行。300 mm 请填在选做表。');
    }
  }
  const fields=[
    {key:'measurements',group:'平衡读数',type:'table',label:'实表 17.1 · 铜棒电阻',rows:['',''],rowHeading:'记录',
      cols:[{key:'L',label:'电压端间距 L',unit:'mm'},...bridgeCols],
      hint:'先核对每段实际接入的标准电阻和倍率臂。反接栏填电源反向后重新调平的外臂读数，单位仍为 Ω。',min:Number.MIN_VALUE,
      def:[[400,0.001,100,'',''],[200,0.001,100,'','']],checkRows:lengths},
    {key:'diameters',group:'铜棒直径',type:'table',label:'实表 17.2 · 铜棒直径',
      rows:['直径 d'],cols:[1,2,3].map(i=>({key:'d'+i,label:'第 '+i+' 次',unit:'mm'})),min:Number.MIN_VALUE,
      hint:'用螺旋测微计在铜棒的不同部位、不同方向共测三次。',def:[['','','']]},
    {key:'bridgeGrade',group:'仪器等级',label:'QJ19 电桥综合等级',unit:'%',def:0.05,min:Number.MIN_VALUE,hint:'0.05 级填 0.05，按实物铭牌核对。综合等级已包含两个桥臂的贡献。'},
    {key:'standardGrade',group:'仪器等级',label:'BZ3 标准电阻等级',unit:'%',def:0.05,min:Number.MIN_VALUE,hint:'报告册标称电阻为 0.001 Ω。此处填写标准电阻的等级数值。'},
    {key:'extra300',group:'选做 · 300 mm',type:'table',label:'教材选做 · 300 mm 平衡读数',rows:['300 mm'],
      cols:bridgeCols,min:Number.MIN_VALUE,optional:true,def:[['','','','']],hint:'仅在实际测过 300 mm 时填写四项。整行留空可直接生成报告。'}
  ];
  function calculate(v) {
    lengths(v.measurements);
    const required=v.measurements.slice().sort((a,b)=>b[0]-a[0]);
    const extra=v.extra300?.[0];
    if(extra?.some(x=>x!=='' && x!=null))required.push([300,...extra]);
    const ds=v.diameters[0].map(Number);
    const grades=[v.bridgeGrade,v.standardGrade].map(Number);
    if(ds.length!==3 || ![...ds,...grades,...required.flat().map(Number)].every(x=>Number.isFinite(x)&&x>0)){
      throw new Error('请填全每组正值。直径需要三次读数，300 mm 选做表可整行留空。');
    }
    const diameter=mean(ds),area=Math.PI*(diameter/1000)**2/4;
    const er=Math.hypot(...grades)/100;
    const records=required.map(row=>{
      const [length,rn,arm,forward,reverse]=row.map(Number);
      const average=(forward+reverse)/2;
      const resistance=average/arm*rn;
      return {length,rn,arm,forward,reverse,average,resistance,delta:resistance*er,rho:resistance*area/(length/1000)};
    });
    if(![area,er,...records.flatMap(r=>[r.resistance,r.delta,r.rho])].every(n=>Number.isFinite(n)&&n>0))throw new Error('结果超出数值范围，请检查读数和单位。');
    return {ds,diameter,area,er,records};
  }
  function compute(v) {
    const {ds,diameter,area,er,records}=calculate(v);
    const main=records.filter(r=>r.length!==300);
    const tableRow=r=>[num(r.rn),String(r.length),num(r.forward),num(r.reverse),num(r.average),num(r.resistance,7)];
    const header=['Rₙ / Ω','L / mm','R外正 / Ω','R外反 / Ω','平均 R外 / Ω','Rₓ / Ω'];
    const tables=[{caption:'实表 17.1　待测铜棒的电阻',head:header,rows:main.map(tableRow)},
      {caption:'实表 17.2　待测铜棒的直径',head:['第 1 次 / mm','第 2 次 / mm','第 3 次 / mm','平均直径 / mm'],rows:[[...ds,diameter].map(x=>num(x))]}];
    if(records.length===3)tables.push({caption:'教材选做　300 mm 铜棒电阻',head:header,rows:[tableRow(records[2])]});
    const steps=[{title:'平衡读数与电阻 · 式（2.6.3）',lines:[{k:'formula',t:'\\bar R_{\\rm out}=(R_+ + R_-)/2,\\qquad R_x=R_N\\bar R_{\\rm out}/R_1'},
      ...records.map(r=>({k:'sub',t:'L='+r.length+'\\,\\mathrm{mm}:\\quad R_x='+tn(r.rn)+'\\,\\frac{('+tn(r.forward)+'+'+tn(r.reverse)+')/2}{'+tn(r.arm)+'}='+tn(r.resistance)+'\\,\\Omega'}))]},
      {title:'电阻不确定度 · 式（2.6.4）至（2.6.7）',lines:[
        {k:'note',t:'两次读数用于抵消近似恒定的热电势。按教材单次测量口径忽略 A 类分量，电桥综合等级和标准电阻等级直接按百分数合成。'},
        {k:'formula',t:'E_r=\\sqrt{(a_{\\rm bridge}/100)^2+(a_N/100)^2},\\qquad \\Delta R_x=R_x E_r'},
        {k:'sub',t:'E_r=\\sqrt{('+tn(Number(v.bridgeGrade))+'/100)^2+('+tn(Number(v.standardGrade))+'/100)^2}='+tn(er*100,5)+'\\%'},
        ...records.map(r=>({k:'res',t:'L='+r.length+'\\,\\mathrm{mm}:\\quad\\Delta R_x='+tn(r.resistance)+'\\times '+tn(er)+'='+tn(r.delta,4)+'\\,\\Omega'}))]},
      {title:'截面积与电阻率 · 式（2.6.8）',lines:[
        {k:'sub',t:'\\bar d=('+ds.map(d=>tn(d)).join('+')+')/3='+tn(diameter)+'\\,\\mathrm{mm}'},
        {k:'sub',t:'S=\\pi(\\bar d\\times10^{-3})^2/4='+tn(area)+'\\,\\mathrm{m}^2'},
        ...records.map(r=>({k:'res',t:'\\rho_{'+r.length+'}=R_x S/L='+tn(r.resistance)+'\\times '+tn(area)+'/'+tn(r.length/1000)+'='+tn(r.rho,4)+'\\,\\Omega\\!\\cdot\\!\\mathrm m'}))]}];
    const points=records.map(r=>[r.length,r.resistance*1000]).sort((a,b)=>a[0]-b[0]);
    const fitSlope=points.reduce((s,p)=>s+p[0]*p[1],0)/points.reduce((s,p)=>s+p[0]*p[0],0);
    const fitLine=[[0,0],[450,fitSlope*450]];
    return {title:'实验十七　双臂电桥测低电阻',method:'教材式（2.6.6）· 仪器等级合成',summary:main.map(r=>r.length+' mm　'+num(r.resistance*1000,5)+' mΩ').join(' / '),sections:[
      {type:'text',mixed:true,title:'实验原理',paras:[
        '双臂电桥（开尔文电桥）用于测量 1 Ω 以下的低电阻。被测电阻与标准电阻都采用四端接法：电流端在外侧、电压端在内侧，以两电压端间距定义 $L$。',
        '平衡时检流计指零，A、B 两点等电位；取 $R_1=R_2$ 并同步调节内、外臂，使连接电阻 $r$ 的影响消失，则 $R_x=R_N\\bar R_{\\rm out}/R_1$，其中 $\\bar R_{\\rm out}=(R_+ + R_-)/2$。',
        '铜棒电阻率 $\\rho=R_x S/L$，$S=\\pi d^2/4$；电桥综合等级与标准电阻等级按方和根合成相对不确定度。'
          ,'四端接法把电流引线电阻和接触电阻排除在电压测量之外；标准电阻与铜棒应置于同一温度，减小热电势。电桥平衡时检流计指零，双臂结构消除连接电阻影响。标准电阻和铜棒采用四端接法，电流端在外、电压端在内。'
          ,'测量时先估测电阻选档，保证检流计有足够灵敏度又不超量程；换向前后电流大小保持一致。四端接法中电压端应接在电流端内侧，以电压端间距作为 L。'
      ]},
      {type:'text',title:'实验内容（简要介绍实验内容和步骤）',paras:[
        '按图接线，铜棒与标准电阻均采用四端接法，电流端在外、电压端在内；检查接线后通电，按估测阻值选好 $R_N$ 与倍率臂 $R_1=R_2$。',
        '先粗调再细调，使检流计指零；在相同电流大小下换向，重新调平并记录正接、反接的外臂读数，记入实表 17.1。',
        '用螺旋测微计在铜棒不同部位、不同方向测三次直径，记入实表 17.2。',
        '按 $R_x=R_N\\bar R_{\\rm out}/R_1$ 计算每段电阻，按 $\\rho=R_xS/L$ 计算电阻率，并合成不确定度。'
          ,'每次换向前后保持电流相同，先粗调再细调；读数前轻敲检流计，直径取不同部位和方向。按估测阻值选 RN 和倍率臂，记录正接、反接外臂读数。'
          ,'接线时先接电流回路，再接电压端；实验结束先断电流再拆线。记录室温，铜棒电阻率随温度变化。'
          ,'每个数据点至少复测一次，确认读数稳定。'
      ]},
      {type:'tables',title:'实验数据',items:tables},
      {type:'steps',title:'数据处理及实验结果',items:steps},
      {type:'result',title:'实验结果汇总',lines:records.map(r=>({t:r.length+' mm'+(r.length===300?'（选做）':'')+'　$R_x='+texExpr(r.resistance,r.delta,'\\Omega')+'$　$\\rho='+tn(r.rho,4)+'\\,\\Omega\\cdot\\mathrm{m}$'}))},
      {type:'chart',title:'数据图表',caption:'每个点对应同一铜棒的一段电压端间距。纵轴将 Ω 换算为 mΩ。',exportName:'双臂电桥-铜棒分段电阻',
        option:{backgroundColor:'#ffffff',title:{text:'铜棒电阻与电压端间距',subtext:'散点为实测；斜线为过原点拟合',left:'center'},grid:{top:80,left:68,right:32,bottom:64},
          tooltip:{trigger:'item',formatter:p=>p.value[0]+' mm · '+num(p.value[1],6)+' mΩ'},
          xAxis:{type:'value',name:'电压端间距 L / mm',nameLocation:'middle',nameGap:32,min:0,max:450},
          yAxis:{type:'value',name:'电阻 Rₓ / mΩ',nameLocation:'middle',nameGap:44,min:0},
          series:[{name:'测量点',type:'scatter',symbolSize:9,itemStyle:{color:'#46524a'},data:points},{name:'线性拟合',type:'line',symbol:'none',lineStyle:{width:2,color:'#7b6a55'},data:fitLine}]}},
      {type:'qa',title:'思考与小结（参考答案）',items:[
        {q:'测量低电阻时，为什么要用较大的电流？应如何选择？',
         a:'低电阻两端电压降很小，电流太小则检流计灵敏度不足、读数误差大。适当增大电流可提高电压降和检零灵敏度；但电流过大会使铜棒和标准电阻发热，改变阻值，因此应在仪器额定电流内选择，以读数稳定、温升可忽略为准。'},
        {q:'为什么被测电阻器和标准电阻器相连接的导线尽可能选用短又粗的导线？',
         a:'短而粗的导线电阻小，可减小连接电阻 $r$ 以及接触电阻对桥臂比的影响。双臂电桥虽然用四端接法削弱 $r$ 的影响，但 $r$ 过大或各臂不对称时仍会引入附加误差，所以连接导线应尽量短、粗，接触要牢靠。'},
        {q:'如果待测电阻器的两个电压端引线电阻较大，对测量结果有无影响？',
         a:'有影响。电压端引线电阻会串入相应桥臂，使实际桥臂比偏离标称值；引线电阻越大、两臂越不对称，附加误差越大。应保证电压端接触良好、引线尽量短，并按四端接法正确接线。'},
        {q:'本实验所给定的待测电阻器属于什么范围（低值、中值、高值）？常用的测量方法有哪些？',
         a:'铜棒电阻远小于 1 Ω，属于低值电阻。常用测量方法有开尔文双臂电桥法、四线伏安法（外侧电流端通电流、内侧电压端测压降，由 $R=U/I$ 求电阻），也可用直流电位差计或微欧计测量。'}
      ]},
      {type:'qa',title:'讨论（参考答案）',items:[
        {q:'你在实验中遇到哪些困难？是如何克服的？',
         a:'主要困难是四端接线容易接反、检流计零位不稳、正反向读数不一致、直径测量位置不易固定。解决方法是先对照图检查电流端与电压端，开机预热并调零；每次换向后重新调平再读数；直径在铜棒不同部位、不同方向各测一次并取平均。'}
      ]}
    ]};
  }
  function workbookSheets(v) {
    const {ds,diameter,records,er}=calculate(v);
    const readings=r=>[r.rn,r.length,r.forward,r.reverse,r.average,r.resistance];
    const heading=['Rₙ / Ω','L / mm','正接 R外 / Ω','反接 R外 / Ω','平均 R外 / Ω','Rₓ / Ω'];
    const sheets=[
      ['实表17.1',[heading,...records.filter(r=>r.length!==300).map(readings)]],
      ['实表17.2',[['第1次 / mm','第2次 / mm','第3次 / mm','平均直径 / mm'],[...ds,diameter]]],
      ['处理结果',[['L / mm','Rₓ / Ω','相对不确定度 / %','ΔRₓ / Ω','ρ / (Ω·m)','类别'],...records.map(r=>[r.length,r.resistance,er*100,r.delta,r.rho,r.length===300?'选做':'报告册'])]]
    ];
    if(records.length===3)sheets.push(['选做300mm',[heading,readings(records[2])]]);
    return sheets;
  }
  function bindForm() {
    const groupFor=key=>document.querySelector('[data-tkey="'+key+'"]').closest('fieldset');
    for(const key of ['measurements','diameters','extra300']){
      const group=groupFor(key);
      const field=fields.find(f=>f.key===key);
      group.querySelectorAll('tbody input').forEach(input=>{
        const column=field.cols[Number(input.dataset.c)];
        input.closest('td').dataset.label=column.label+' / '+column.unit;
      });
      const output=h('output','reading-preview');
      output.setAttribute('aria-live','off');
      group.append(output);
      function refresh(){
        const rows=Array.from(group.querySelectorAll('.data-table tbody tr'),tr=>Array.from(tr.querySelectorAll('input'),i=>i.valueAsNumber));
        const ready=row=>row.every(n=>Number.isFinite(n)&&n>0);
        if(key==='diameters'){
          output.textContent=ready(rows[0])?'平均直径　'+num(mean(rows[0]),6)+' mm':'填完三次读数后显示平均直径。';
          return;
        }
        const summaries=[];
        for(const row of rows){
          if(!ready(row))continue;
          const [length,rn,arm,forward,reverse]=key==='extra300'?[300,...row]:row;
          const avg=(forward+reverse)/2;
          summaries.push(length+' mm　平均外臂 '+num(avg)+' Ω，铜棒电阻 '+num(rn*avg/arm*1000,6)+' mΩ');
        }
        output.textContent=summaries.join('\n')||(key==='extra300'?'此项可留空。':'每填完一行，即可核对该段的平均外臂和铜棒电阻。');
      }
      group.addEventListener('input',refresh);refresh();
    }
    const details=h('details','bridge-ranges');
    details.append(h('summary',null,'按估测阻值查电桥档位'));
    const table=h('table','rtable'),head=table.createTHead().insertRow();
    for(const title of ['估测 Rₓ / Ω','Rₙ / Ω','R₁＝R₂ / Ω'])head.append(h('th',null,title));
    const body=table.createTBody();
    ranges.forEach(row=>{const tr=body.insertRow();row.forEach(value=>tr.insertCell().textContent=value);});
    details.append(table,h('p',null,'教材表 2.6.1。按实际选用的标准电阻和倍率臂填写。'));
    groupFor('measurements').append(details);
  }
  const exp={id:'kelvin',name:'双臂电桥测低电阻',room:'216',cat:'电磁学',icon:'bridge',tags:['实验十七','QJ19 单双桥','铜棒电阻率'],
    desc:'按实表 17.1、17.2 录入两段铜棒的换向读数与三次直径，计算分段电阻、不确定度和电阻率。',
    principle:'图 2.6.1 中电流端在外、电压端在内。取相等的倍率臂，同步调节内外臂，正反向调平后取外臂平均值。仪器等级按式（2.6.6）合成，电阻率按式（2.6.8）计算。',
    blankStart:true,fields,compute,workbookSheets,
    example(){const v=defaultsFrom(this);v.measurements=[[400,0.001,100,342.2,341.8],[200,0.001,100,171.1,170.9]];v.diameters=[[1.598,1.600,1.602]];return v;}
  };
  return {exp,calculate,bindForm};
})();
EXPERIMENTS.push(Kelvin.exp);
CALIB.kelvin='ok';
EXP_BRIDGE.name='单双桥测电阻（通用）';


