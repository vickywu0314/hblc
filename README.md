# 系统性红斑狼疮 H5（hblc）

原生 HTML / CSS / JS 静态多页面，目录结构和页面风格参照 `fibromyalgia-h5`。
页面内容按墨刀原型「系统性红斑狼疮 V2.4」的 55 个页面重建，并按 V2.5（2026-12-31）及其批注补充规则；原型的结构化导出在 `docs/prototype/`。

已接入后端接口 `/api/sle/patient/...`。目前是测试阶段，登录校验还没有做，请不要录入真实患者资料。

## 目录

| 路径 | 内容 | 原型页面 |
|---|---|---|
| `patient-list.html` | 患者列表（入口） | P01 |
| `patient-add.html` | 录入患者 | P02 |
| `follow-up-list.html` | 随访记录：打开、新增、删除 | 无 |
| `patient-detail.html` | 录入主页，11 个模块入口和完成度 | P04 |
| `case-view.html` | 查看随诊病例 | P03 |
| `sle-basic-info/` | 基本信息、纳入标准 | P05–P06 |
| `sle-medical-history/` | 既往病史及合并症、既往系统受累表现 | P07–P08 |
| `sle-treatment-history/` | SLE治疗史 | P09 |
| `sle-assessment/` | SLE疾病综合评估目录及 7 个量表（SF-36 共 9 页） | P10–P25 |
| `sle-tongue-pulse/` | 中医舌脉 | P26 |
| `sle-tcm-treatment/` | 中医辨证施治目录及 9 个证型 | P27–P36 |
| `sle-medication/` | 中成药用药记录、西药记录 | P37–P38 |
| `sle-lab/` | 检验 13 页 | P39–P51 |
| `sle-auxiliary-exam/` | 辅助检查 3 页 | P52–P54 |
| `sle-adverse-event/` | 不良事件 | P55 |
| `css/common.css` | 入口页样式（沿用 fibromyalgia-h5） | |
| `css/form.css` | 各模块表单页的公共样式 | |
| `js/sle-fields.js` | 表单控件与接口字段的对应表 | |
| `js/sle-rules.js` | 原型批注里的规则：量表计分、检验参考范围、必填项 | |
| `js/sle-api.js` | 接口调用、医生身份 | |
| `js/sle-store.js` | 草稿、模块配置、提交与读取 | |
| `js/sle-form.js` | 表单页公共行为：回填、条件显示、未查、多条记录、进度、保存 | |
| `js/sle-menu.js` | 目录页的状态和进度 | |
| `js/ocr.js`、`js/ocr-parse.js`、`css/ocr.css` | 检验报告 OCR 识别填充：界面流程、接口结果与表单字段的对应 | |
| `server/` | OCR 中转服务及部署配置，不随静态页面发布 | |

## 后端接口

字段约定见 [`docs/SLE接口字段说明.md`](docs/SLE接口字段说明.md)，改字段名时要和 `js/sle-fields.js` 一起改。

- 流程：患者列表 → 随访记录 → 录入主页 → 各模块。点「保存」时提交该模块；没点保存的内容只在当前标签页里（sessionStorage）。
- 新患者在第一次点「保存」时建档。保存失败会留在本页，可以再点一次；请求超时后重试会先查是否已建好，不会重复建档。
- 医生身份：App 的 `WenwenClass.getUserId()` → 网址 `?doctorId=` 或 `?userId=`（同一标签页内会记住）→ 都没有则提示在 App 内打开。
- 页面请求同源的 `/api`，线上由 Nginx 转发（`server/nginx-api.conf`）；本地在 `.env.development` 写 `VITE_DEV_API_TARGET=后端地址`。

## 录入规则（原型 V2.5 批注）

规则数据都在 `js/sle-rules.js`，调整时改这一个文件。

- 基本信息、纳入标准、既往病史、SLE 治疗史只在基线录入；随访主页不显示，访视日期改在主页填写（不早于基线、不晚于今天）。
- 必填项标红色星号。漏填时点保存会提示并定位，可以补填，也可以「先保存，稍后补填」，此时该模块不算完成。检验项目标「未查」算已填；没有用药可直接保存。
- 检验项目显示参考范围，手工填数值时自动选「正常 / 异常」，可改选。红细胞、血红蛋白、比容、ALT、AST、ALP、GGT、Cr、UA、ESR、CK 的范围按女性处理，男性患者不自动判断。OCR 填入的仍以报告为准。
- SLE-DAS 按原型公式计算；SLEDAI-2K 原型没写分值，用公开的标准分值（原型没有「心包炎」一项，未计入）；SDI 每项 1 分，原型注明的「多于 1 次/处」计 2 分，终末期肾脏病按标准量表计 3 分。结果作为 `totalScore` 提交。

## 导出病历

与纤维肌痛 H5 一致：`case-view.html` 点「导出病历」，从 `case/detail` 取服务器上已保存的病例（未建档时用本地草稿），在前端生成 A4 PDF（`js/case-export.js`），交给 App 的 `savePdf` 保存，浏览器里直接下载，然后打开全屏预览。没点保存的内容和图片不会进 PDF；后端不需要导出接口。App 接口见 [`docs/导出病历-App接口说明.md`](docs/导出病历-App接口说明.md)。

## 检验报告 OCR

入口：主页「检验」下的「去识别」，以及 8 个数值型检验页的圆形「OCR」悬浮按钮（可拖动，松手贴边）。
流程：手机缩小照片 → `POST /h5-ocr/recognize`（`server/ocr-relay.mjs`）→ OCR 接口（github `vickywu0314/ocr`）→ 百度智能云。识别结果必须人工核对后才填入表单。

- 需要中转，是因为 OCR 接口的密钥只能放后端、且只接收公网图片链接。照片只在中转服务内存里保留几秒，用随机临时链接给 OCR 服务下载，结束即删；不写磁盘，不返回患者姓名等信息。
- 只有接口判定 `MATCHED`、`needsReview=false` 且单位与表单一致的项目自动匹配；其余显示原因，点「核对无误，填入」才填。补体、前白蛋白、PT/APTT/INR、尿蛋白等接口字典没有收录，每次都要确认，收录后在 `js/ocr-parse.js` 的 `CODES` 加编码即可。
- 防刷：校验来源、每 IP 每分钟 20 次、每天共 500 次。页面没有登录，正式上线前要加登录校验。
- 部署：`ocr-relay.mjs` 放 `/opt/hblc-ocr-relay/`，`hblc-ocr-relay.service` 放 `/etc/systemd/system/`，`nginx-location.conf` 加进站点配置；密钥写在服务器的 `/etc/hblc-ocr-relay.env`（`OCR_API_KEY`、`OCR_APP_ID`、`PUBLIC_BASE`、`PORT`），不要提交到仓库。

OCR 结果的「正常 / 异常」只按报告上印的参考范围或升降箭头判断，不用内置参考范围。抗体、淋巴细胞、结核、梅毒、妊娠试验页暂不支持。

表单页里每个控件的 `name` 是原型字段 ID 把 `-` 换成 `_`（例如 `p05_f003`），可以在 `docs/prototype/screens.json` 里查到对应的字段。

## 开发

```sh
npm install
npm run dev
```

也可以不装依赖，直接用任意静态服务器打开根目录，例如 `python3 -m http.server`，然后访问 `patient-list.html`（这样看不到后端数据）。
页面是 App WebView 页面，不带 H5 顶部导航，标题和返回由原生 App 提供。

## 部署

```sh
npm run build
```

把 `dist/` 的内容部署到静态服务器，入口是 `index.html`。

## 尚未确定、需要项目方和医学人员确认的内容

- SLEDAI-2K 的疾病活动度分级标准；SLEDAI-2K、SDI 采用的标准分值是否认可；SLE-DAS 里「关节炎」按肿胀关节数 ≥1、两道皮肤黏膜血管炎题和两道脱发题各按一项计，是否正确。
- SF-36、LupusQoL 没有自动计分：SF-36 批注的权重与页面选项个数对不上；LupusQoL 批注写的是 20 题的焦虑评分，与 34 题的问卷不符。
- 胸部 CT 的「OCR识别填充」（V2.5 新增）没有做：OCR 服务目前只支持检验报告单。
- 参考范围在男性患者中的取值。
- 检验单位已按国内医院报告的常用写法调整，与原型不同：BUN、Urea 为 mmol/L（原型 umol/L），前白蛋白为 mg/L（原型 g/L），UA 补 μmol/L，红细胞比容补 %。尿蛋白肌酐比各医院单位不一，仍未规定。
- 2026-12-31 修改点（原型里没有的字段用英文后缀命名）：基本信息增加 `p05_residence` 居住地、`p05_annual_cost` 年度医疗费用、`p05_insurance` 医保类型、`p05_hip` 臀围、`p05_waist` 腰围、`p05_adverse_count` 不良妊娠次数、`p05_adverse_note` 不良妊娠备注，删除 `p05_f028` 有无生育需求；既往系统受累每组增加总开关 `p08_sys_*`，选「无」时本组各项都记为「无」；SLE 治疗史的首发、首次诊断、确诊、用药日期精确到月（`YYYY-MM`），中成药、西药页仍到日；检验 13 页取消整页「未查」，改为每项标题右侧单独「未查」，填了结果就不显示（存为该项单选字段的 `未查`；没有单选字段的用 `p42_elisa_skip`、`p51_skip`）。
- 条件显示规则、字段类型和单位。现有的条件显示是按字段文字推断的，见各页面的 `data-show-when` / `data-hide-when`。
- 登录校验、图片上传存储。
