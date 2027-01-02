# 系统性红斑狼疮（SLE）接口：字段约定

给后端同事。前端已按这份约定提交和读取，请按同样的名称补全接口的入参和返回。

- 提交：`POST /api/sle/patient/case/add`
- 读取：`GET /api/sle/patient/case/detail`
- 完整示例：[`SLE接口示例.json`](./SLE接口示例.json)（前端自动填满所有页面后实际发出的内容，值是测试值）
- 前端对应表：`js/sle-fields.js`

## 一、请先看：补字段时不要丢数据

2027-01-01 实测，接口现在的行为是：

- `jbxx` 只认接口里已有的字段，多出来的会被丢掉。
- 其余 10 个模块在文档里只有 `finish`，但实际会把前端提交的内容**整段原样保存、原样返回**，所以现在已经能存能取。

给这 10 个模块补实体类时，**漏掉或写错一个字段名，该字段就会从“能存”变成“存不住”**。请对照下面的表补全；已存的测试数据也请保持可读。

## 二、命名规则

1. **模块名**用接口已有的 11 个：`jbxx jwbs zls zhpg zysm bzsz zcy xy jy fzjc blsj`。
2. **字段名**用英文小驼峰，入参和返回完全同名。
3. 一个模块有多个页面或量表时，**每个页面一个子对象**，例如 `jy.bloodRoutine.wbc`、`zhpg.sledai2k.fever`。
4. **值一律是字符串**，数字也是（`"4.26"`），沿用 `jbxx` 现有写法；多选是字符串数组。单选和多选都存**页面上的中文原文**，不要转成编码。
5. 日期 `YYYY-MM-DD`；只到月的 `YYYY-MM`。
6. **没填的传 `""`，多选没选传 `[]`**。返回 `null`、`""` 或不返回，前端都按没填处理。整页没填过时，该子对象不提交。
7. 多条记录用对象数组，顺序就是页面顺序。
8. 检验项目成对出现：**`xxx` 是数值，`xxxResult` 是判定**。某项没查时，`xxxResult` 为 `"未查"`，`xxx` 为 `""`。
9. 抗体另有 `xxxNote`（检查结果补充）；淋巴细胞另有 `xxxUnit`（单位）、`xxxRemark`（备注）。
10. 图片字段以 `ImageUrl` 结尾，存 `/api/upload/image` 返回的地址。
11. `finish`（boolean）：模块和每个子对象都有，表示该模块或该页已全部保存。必须存并返回，前端靠它显示完成状态。
12. 字段名刻意避开了第二个字母大写（`dDimer`）和 `is` 开头，这两种在 Lombok / Jackson 下返回时会变名。

## 三、提交方式

每次点「保存」**只提交一个模块**，`part` 是模块名，请求里只有这个模块：

```json
{ "id": 1, "patientId": 1, "doctorId": 1, "researchType": 13, "visitDate": "2026-05-06", "page": 1, "part": "jy", "jy": { "...": "整个检验模块" } }
```

- 该模块整段覆盖，**没带的模块保持原样，不要清空**（现在就是这样）。
- `id` 为 `null`：新建随访记录；`patientId` 也为 `null`：同时新建患者。新建时第一次提交一定是 `part = jbxx`。
- 返回的 `data` 必须有 `id`（随访记录）和 `patientId`，新患者还要有 `researchNo`（现在就是这样）。
- 既往病史、治疗史只放在顶层 `jwbs`、`zls`；`jbxx.diseaseHistory`、`jbxx.treatmentHistory` 前端不用。

## 四、需要后端处理的问题

| 问题 | 说明 |
|---|---|
| **图片上传不可用** | `/api/upload/image` 目前返回 500，是存储服务的配置问题。舌图、处方图、检查图都依赖它。返回的图片地址请用 https，否则页面可能显示不出来。 |
| 药品详情为空 | `drug/detail` 查「硫酸羟氯喹片」没有数据，前端暂时只用 `xyzcy/dict` 做药名联想。 |
| 中成药名称有空格 | `xyzcy/dict` 里很多中成药名前后带空格，前端已去掉，建议清理数据。 |

## 五、各模块字段


### `jbxx` 基本信息

字段名沿用接口里已有的，一个没改。`name` 姓名、`idCard` 身份证号每次都会带上；`bmi` 由前端按身高体重算好。

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `birthDate` | 出生日期 | string，日期 | YYYY-MM-DD |
| `gender` | 性别 | string，单选 | 男 / 女 |
| `ethnicity` | 民族 | string，单选 | 汉族 / 壮族 / 回族 / 其他 |
| `ethnicityOther` | 其他民族 | string，文本 |  |
| `residence` | 居住地 | string，文本 |  |
| `occupation` | 职业 | string，单选 | 无业 / 离退休 / 学生 / 职员 / 农林牧渔业 / 管理 / 科研 / 教育 / 艺术 / 公职人员 / 第三产业服务人员 / 个体经营 / 其他 |
| `occupationOther` | 其他职业 | string，文本 |  |
| `education` | 教育程度 | string，单选 | 文盲 / 小学 / 初中 / 中专/高中 / 大专/本科 / 研究生或以上 |
| `annualCost` | 年度医疗费用 | string，单选 | ＜3000元 / 3000-4999元 / 5000-9999元 / 10000-19999元 / 20000-49999元 / ≥50000元 / 不清楚 |
| `insuranceType` | 医保类型 | string，单选 | 职工基本医疗保险 / 城乡居民基本医疗保险 / 公费医疗或离休干部医疗待遇 / 商业保险 / 其他政府医疗保障 / 无基本医保 |
| `marriage` | 婚姻状况 | string，单选 | 未婚 / 已婚 / 离婚 / 丧偶 |
| `lifestyleCheckDate` | 生活习惯：检查日期 | string，日期 | YYYY-MM-DD |
| `drinkAmount` | 饮酒 | string，数字 | ml/天 |
| `smokingPerDay` | 吸烟 | string，数字 | 支/天 |
| `vitalCheckDate` | 生命体征：检查日期 | string，日期 | YYYY-MM-DD |
| `temperature` | 体温 | string，数字 | ℃ |
| `heartRate` | 心率 | string，数字 | 次/分钟 |
| `systolic` | 血压（收缩压） | string，数字 | mmHg |
| `diastolic` | 血压（舒张压） | string，数字 | mmHg |
| `examCheckDate` | 体格检查：检查日期 | string，日期 | YYYY-MM-DD |
| `hip` | 臀围 | string，数字 | cm |
| `waist` | 腰围 | string，数字 | cm |
| `height` | 身高 | string，数字 | cm |
| `weight` | 体重 | string，数字 | kg |
| `gravidity` | 怀孕次数（G） | string，数字 |  |
| `parity` | 分娩次数（P） | string，数字 |  |
| `currentPregnancy` | 当前有无妊娠 | string，单选 | 有 / 无 |
| `adversePregnancy` | 有无不良妊娠（除人工流产以外） | string，单选 | 有 / 无 |
| `adversePregnancyCount` | 不良妊娠次数 | string，数字 | 次 |
| `adversePregnancyNote` | 不良妊娠备注 | string，多行文本 |  |
| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `westernInclusion` | 1、西医诊断标准：符合2012年国际狼疮研究临床协作组（SLICC）或2019年EULAR/ACR制定的SLE分类标准 | string，单选 | 是 / 否 |
| `tcmInclusion` | 2、中医诊断符合SLE标准（参照《系统性红斑狼疮中西医结合诊疗指南（2023版）》） | string，单选 | 是 / 否 |
| `voluntaryInclusion` | 3、自愿参与本项研究，并签署知情同意书 | string，单选 | 是 / 否 |
| `informedConsent` | 患者知情同意书 | string，多选 | 患者知情同意书 |
| `consentDate` | 知情同意书签署日期 | string，日期 | YYYY-MM-DD |
| `visitDate` | 访视日期 | string，日期 | YYYY-MM-DD |

### `jwbs` 既往病史及合并症


#### `jwbs.comorbidity` 既往病史及合并症

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `hypertension` | 有无明确的高血压病病史 | string，单选 | 无 / 未知 / 有 |
| `hypertensionDate` | 高血压病：最初诊断日期 | string，日期 | YYYY-MM-DD |
| `diabetes` | 有无明确的糖尿病病史 | string，单选 | 无 / 未知 / 有 |
| `diabetesDate` | 糖尿病：最初诊断日期 | string，日期 | YYYY-MM-DD |
| `hyperlipidemia` | 有无明确的高血脂病史 | string，单选 | 无 / 未知 / 有 |
| `hyperlipidemiaDate` | 高血脂：最初诊断日期 | string，日期 | YYYY-MM-DD |
| `renalBiopsy` | 有无明确的肾脏活检 | string，单选 | 无 / 未知 / 有 |
| `renalBiopsyDate` | 肾脏活检：最初诊断日期 | string，日期 | YYYY-MM-DD |
| `renalBiopsyDiagnosis` | 肾脏活检：疾病诊断名称 | string，文本 |  |
| `otherChronic` | 有无明确的其他慢性疾病病史 | string，单选 | 无 / 未知 / 有 |
| `otherChronicDate` | 其他慢性疾病：最初诊断日期 | string，日期 | YYYY-MM-DD |
| `otherChronicDiagnosis` | 其他慢性疾病：疾病诊断名称 | string，文本 |  |
| `malignancy` | 有无明确的恶性肿瘤病史 | string，单选 | 无 / 未知 / 有 |
| `malignancyDate` | 恶性肿瘤：最初诊断日期 | string，日期 | YYYY-MM-DD |
| `malignancyDiagnosis` | 恶性肿瘤：疾病诊断名称 | string，文本 |  |
| `fragilityFracture` | 有无明确的脆性骨折 | string，单选 | 无 / 未知 / 有 |
| `fragilityFractureDate` | 脆性骨折：最初诊断日期 | string，日期 | YYYY-MM-DD |
| `fragilityFractureDiagnosis` | 脆性骨折：疾病诊断名称 | string，文本 |  |
| `surgery` | 有无明确的手术史 | string，单选 | 无 / 未知 / 有 |
| `surgeryDate` | 手术史：最初诊断日期 | string，日期 | YYYY-MM-DD |
| `surgeryDiagnosis` | 手术史：疾病诊断名称 | string，文本 |  |

#### `jwbs.systemInvolvement` 既往系统受累表现

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `skinInvolved` | 有无皮肤黏膜受累 | string，单选 | 无 / 有 |
| `acuteCutaneousLupus` | 1. 急性或亚急性皮肤型狼疮（蝶形红斑、狼疮性丘疹样皮疹、光过敏等） | string，单选 | 无 / 有 |
| `chronicCutaneousLupus` | 2. 慢性皮肤型狼疮（经典型盘状红斑、增殖性疣状狼疮、狼疮脂膜炎等） | string，单选 | 无 / 有 |
| `musculoskeletalInvolved` | 有无肌肉骨骼受累 | string，单选 | 无 / 有 |
| `arthritis` | 1. 关节炎 | string，单选 | 无 / 有 |
| `myositis` | 2. 肌炎 | string，单选 | 无 / 有 |
| `bloodInvolved` | 有无血液系统受累 | string，单选 | 无 / 有 |
| `hemolyticAnemia` | 1. 溶血性贫血 | string，单选 | 无 / 有 |
| `leukopenia` | 2. 至少一次白细胞减少（＜4×10⁹/L）或淋巴细胞减少（＜1×10⁹/L） | string，单选 | 无 / 有 |
| `thrombocytopenia` | 3. 至少一次血小板减少（＜100×10⁹/L） | string，单选 | 无 / 有 |
| `ttp` | 4. 血栓性血小板减少性紫癜(TTP) | string，单选 | 无 / 有 |
| `bloodNeuropathy` | 5. 神经病变：癫痫、精神障碍、多发性单神经炎，或脊髓炎、外周及颅神经病变，或急性精神混乱状态（除外中毒、代谢、尿毒症、药物） | string，单选 | 无 / 有 |
| `serositisInvolved` | 有无浆膜炎 | string，单选 | 无 / 有 |
| `pleuritisPericarditis` | 1. 浆膜炎：胸膜炎和心包炎 | string，单选 | 无 / 有 |
| `renalInvolved` | 有无肾脏病变 | string，单选 | 无 / 有 |
| `proteinuriaOrCast` | 1. 24h尿蛋白＞0.5g或红细胞管型 | string，单选 | 无 / 有 |
| `neuroInvolved` | 有无神经病变 | string，单选 | 无 / 有 |
| `asepticMeningitis` | 1. 无菌性脑膜炎 | string，单选 | 无 / 有 |
| `cerebralVasculitis` | 2. 脑血管炎 | string，单选 | 无 / 有 |
| `demyelinatingSyndrome` | 3. 脱髓鞘综合征 | string，单选 | 无 / 有 |
| `myelopathy` | 4. 脊髓病变 | string，单选 | 无 / 有 |
| `acuteConfusion` | 5. 谵妄/急性精神错乱状态 | string，单选 | 无 / 有 |
| `acuteDemyelinatingPolyradiculopathy` | 6. 急性脱髓鞘性多发神经根病 | string，单选 | 无 / 有 |
| `mononeuropathy` | 7. 单神经病(单发/多发) | string，单选 | 无 / 有 |
| `cranialNeuropathy` | 8. 颅神经病 | string，单选 | 无 / 有 |
| `plexopathy` | 9. 神经丛病 | string，单选 | 无 / 有 |
| `polyneuropathy` | 10. 多神经病 | string，单选 | 无 / 有 |
| `epilepsy` | 11. 癫痫 | string，单选 | 无 / 有 |
| `statusEpilepticus` | 12. 癫痫持续状态 | string，单选 | 无 / 有 |
| `cerebrovascularDisease` | 13. 脑血管病 | string，单选 | 无 / 有 |
| `cognitiveDysfunction` | 14. 认知障碍 | string，单选 | 无 / 有 |
| `movementDisorder` | 15. 运动障碍 | string，单选 | 无 / 有 |
| `autonomicDysfunction` | 16. 自主神经失调 | string，单选 | 无 / 有 |
| `cerebellarAtaxia` | 17. 小脑共济失调 | string，单选 | 无 / 有 |
| `severeHeadache` | 18. 头痛——严重，不间断 | string，单选 | 无 / 有 |
| `migraineHeadache` | 19. 偏头痛/丛集性头痛/紧张性头痛 | string，单选 | 无 / 有 |
| `hypertensiveHeadache` | 20. 高血压性头痛 | string，单选 | 无 / 有 |
| `moodDisorder` | 21. 情感障碍(抑郁/躁狂) | string，单选 | 无 / 有 |
| `anxietyDisorder` | 22. 焦虑障碍 | string，单选 | 无 / 有 |
| `giInvolved` | 有无胃肠道受累 | string，单选 | 无 / 有 |
| `peritonitis` | 1. 腹膜炎 | string，单选 | 无 / 有 |
| `lupusEnteritis` | 2. 狼疮性肠炎/结肠炎 | string，单选 | 无 / 有 |
| `malabsorption` | 3. 吸收不良 | string，单选 | 无 / 有 |
| `proteinLosingEnteropathy` | 4. 蛋白丢失性肠病 | string，单选 | 无 / 有 |
| `pseudoObstruction` | 5. 假性肠梗阻 | string，单选 | 无 / 有 |
| `hepatitis` | 6. 肝炎 | string，单选 | 无 / 有 |
| `acuteCholecystitis` | 7. 急性胆囊炎 | string，单选 | 无 / 有 |
| `acutePancreatitis` | 8. 急性胰腺炎 | string，单选 | 无 / 有 |
| `eyeInvolved` | 有无眼科受累 | string，单选 | 无 / 有 |
| `orbitalInflammation` | 1. 眼眶炎症伴肌炎和/或眼外肌肿胀和/或眼球突出 | string，单选 | 无 / 有 |
| `keratitis` | 2. 角膜炎 | string，单选 | 无 / 有 |
| `anteriorUveitis` | 3. 前色素膜炎 | string，单选 | 无 / 有 |
| `posteriorUveitis` | 4. 后色素膜炎/视网膜炎 | string，单选 | 无 / 有 |
| `scleritis` | 5. 巩膜炎 | string，单选 | 无 / 有 |
| `retinalVasoOcclusion` | 6. 视网膜/脉络膜血管阻塞性病变 | string，单选 | 无 / 有 |
| `cottonWoolSpots` | 7. 孤立性棉絮状斑(细胞样体) | string，单选 | 无 / 有 |
| `opticNeuritis` | 8. 视神经炎 | string，单选 | 无 / 有 |
| `ischemicOpticNeuropathy` | 9. 前部缺血性视神经病 | string，单选 | 无 / 有 |
| `cardiopulmonaryInvolved` | 有无心脏呼吸受累 | string，单选 | 无 / 有 |
| `pulmonaryHypertension` | 1. 肺动脉高压 | string，单选 | 无 / 有 |
| `myocarditis` | 2. 心肌炎 | string，单选 | 无 / 有 |
| `arrhythmia` | 3. 心律失常 | string，单选 | 无 / 有 |
| `valveDysfunction` | 4. 瓣膜功能障碍 | string，单选 | 无 / 有 |
| `pulmonaryHemorrhage` | 5. 肺出血/肺血管炎 | string，单选 | 无 / 有 |
| `interstitialPneumonitis` | 6. 间接性肺泡炎/间接性肺炎 | string，单选 | 无 / 有 |
| `shrinkingLung` | 7. 肺皱缩综合征 | string，单选 | 无 / 有 |
| `aortitis` | 8. 主动脉炎 | string，单选 | 无 / 有 |
| `coronaryArteritis` | 9. 冠状动脉炎 | string，单选 | 无 / 有 |
| `thrombosisInvolved` | 有无血栓 | string，单选 | 无 / 有 |
| `venousThrombosis` | 1. 静脉血栓 | string，单选 | 无 / 有 |
| `otherInvolved` | 有无其他受累表现 | string，单选 | 无 / 有 |
| `otherContent` | 1. 其他内容 | string，单选 | 无 / 有 |

### `zls` SLE治疗史

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `historyStatus` | 病史情况 | string，单选 | 无 / 未知 / 有 |
| `onsetDate` | 首发时间 | string，年月 | YYYY-MM（旧数据可能带日） |
| `firstDiagnosisDate` | 首次诊断日期 | string，年月 | YYYY-MM（旧数据可能带日） |
| `chiefComplaint` | 主诉 | string，多行文本 |  |
| `previousDrugTherapy` | 既往药物治疗 | string，单选 | 无 / 有 |
| `familyRelation` | 与患者关系 | string，文本 |  |
| `familyStatus` | 现状 | string，文本 |  |
| `familyDiagnosisDate` | 确诊时间 | string，年月 | YYYY-MM（旧数据可能带日） |

`zls.drugs`：对象数组，既往药物，页面最多 3 条，空记录不提交。

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `drugName` | 药物名称 | string，文本 |  |
| `singleDose` | 单次剂量 | string，文本 |  |
| `frequency` | 给药频率 | string，文本 |  |
| `medicationDate` | 用药日期 | string，年月 | YYYY-MM |
| `ongoing` | 用药是否持续 | string，单选 | 是 / 否 |
| `remark` | 备注/治疗效果评价 | string，多行文本 |  |

### `zhpg` SLE疾病综合评估


#### `zhpg.sledai2k` SLE疾病活动性指数2000（SLEDAI-2K）

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `totalScore` | 总分 | string，数字 | 前端自动计算；未填完为 `""` |
| `assessDate` | 评估日期 | string，日期 | YYYY-MM-DD |
| `seizure` | 新发癫痫 | string，单选 | 无 / 有 |
| `psychosis` | 精神病 | string，单选 | 无 / 有 |
| `organicBrainSyndrome` | 器质性脑病 | string，单选 | 无 / 有 |
| `cranialNerveDisorder` | 颅神经病变 | string，单选 | 无 / 有 |
| `visualDisturbance` | 视觉障碍 | string，单选 | 无 / 有 |
| `lupusHeadache` | 狼疮性头痛 | string，单选 | 无 / 有 |
| `cerebrovascularAccident` | 脑血管意外 | string，单选 | 无 / 有 |
| `vasculitis` | 血管炎 | string，单选 | 无 / 有 |
| `arthritis` | 关节炎 | string，单选 | 无 / 有 |
| `myositis` | 肌炎 | string，单选 | 无 / 有 |
| `hematuria` | 血尿 | string，单选 | 无 / 有 |
| `proteinuria` | 尿蛋白 | string，单选 | 无 / 有 |
| `pyuria` | 脓尿 | string，单选 | 无 / 有 |
| `alopecia` | 脱发 | string，单选 | 无 / 有 |
| `rash` | 皮疹 | string，单选 | 无 / 有 |
| `mucosalUlcer` | 粘膜溃疡 | string，单选 | 无 / 有 |
| `pleurisy` | 胸膜炎 | string，单选 | 无 / 有 |
| `lowComplement` | 低补体血症 | string，单选 | 无 / 有 |
| `urinaryCasts` | 管型尿 | string，单选 | 无 / 有 |
| `antiDsDna` | 抗ds-DNA | string，单选 | 无 / 有 |
| `fever` | 发热 | string，单选 | 无 / 有 |
| `thrombocytopenia` | 血小板降低 | string，单选 | 无 / 有 |
| `leukopenia` | 白细胞减少 | string，单选 | 无 / 有 |

#### `zhpg.sleDas` SLE-DAS

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `totalScore` | SLE-DAS 结果 | string，数字 | 前端自动计算，两位小数；未填完为 `""` |
| `swollenJointCount` | 1. 28个关节中肿胀关节数量 SJC，范围0–28 | string，数字 | 个 |
| `mucocutaneousVasculitis` | 2. 皮肤黏膜血管炎 | string，单选 | 是 / 否 |
| `vasculitisOrChilblain` | 3. 皮肤黏膜血管炎或冻疮样狼疮 | string，单选 | 是 / 否 |
| `localizedRash` | 4. 局限性皮疹 | string，单选 | 是 / 否 |
| `generalizedRash` | 5. 全身性皮疹 | string，单选 | 是 / 否 |
| `alopecia` | 6. 脱发 | string，单选 | 是 / 否 |
| `mucosalUlcer` | 7. 黏膜溃疡 | string，单选 | 是 / 否 |
| `lowComplement` | 8. 低补体血症 | string，单选 | 是 / 否 |
| `antiDsDnaIncreased` | 9. 抗 dsDNA 抗体升高 | string，单选 | 是 / 否 |
| `severeAlopecia` | 10. 脱发(重度，活动性) | string，单选 | 是 / 否 |
| `urineProtein24h` | 11. 24小时尿蛋白定量 | string，数字 | mg/24h |
| `plateletCount` | 12. 血小板数量 | string，数字 | ×10⁹/L |
| `leukocyteCount` | 13. 白细胞数量 | string，数字 | ×10⁹/L |
| `neuropsychiatric` | 14. 神经精神系统受累 | string，单选 | 是 / 否 |
| `systemicVasculitis` | 15. 系统性血管炎（包括狼疮性肠炎） | string，单选 | 是 / 否 |
| `cardiopulmonary` | 16. 心肺系统受累 | string，单选 | 是 / 否 |
| `myositis` | 17. 肌炎 | string，单选 | 是 / 否 |
| `serositis` | 18. 浆膜炎（胸膜炎、心包炎或无菌性腹膜炎） | string，单选 | 是 / 否 |
| `hemolyticAnemia` | 19. 溶血性贫血 | string，单选 | 是 / 否 |

#### `zhpg.pga` 医生对疾病的综合评估（PGA）

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `needReassess` | 是否需要再次评估 | string，单选 | 是 / 否 |
| `assessDate` | 评估日期 | string，日期 | YYYY-MM-DD |
| `score` | 你对你的病人目前的疾病活动如何评价？ | string，数字 | 0～3，可带小数 |

#### `zhpg.tcmSyndrome` 中医证候积分

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `fever` | 发热 | string，单选 | 无 / 37.5～37.9℃ / 38～38.9℃ / 39℃以上 |
| `coldIntolerance` | 畏寒肢冷 | string，单选 | 无 / 微有畏寒 / 畏寒肢冷明显 / 畏寒欲加衣被 |
| `sweating` | 自汗或盗汗 | string，单选 | 无 / 偶有 / 持续1周以内 / 持续1周以内或自汗盗汗不止 |
| `dryMouth` | 口干 | string，单选 | 无 / 口干可不饮水 / 口干饮水可解 / 饮水也不解口干 |
| `poorAppetite` | 纳差 | string，单选 | 无 / 近3日内 / ＞3日，但不超过1周内 / ＞1周，或体重明显下降 |
| `looseStool` | 便溏 | string，单选 | 无 / 偶有 / 时有 / 持续1周以上 |
| `insomnia` | 失眠 | string，单选 | 无 / 偶有失眠 / 每天失眠 / 需服药才能入睡 |
| `fatigue` | 乏力 | string，单选 | 无 / 活动时即感乏力 / 稍有活动即有乏力 / 不欲活动,喜卧床 |
| `foamyUrine` | 泡沫尿 | string，单选 | 无 / 有 |
| `clearProfuseUrine` | 小便清长 | string，单选 | 无 / 有 |
| `yellowUrine` | 小便黄赤 | string，单选 | 无 / 有 |
| `hairLoss` | 脱发 | string，单选 | 无 / 少量脱发，梳头时明显 / 用手轻掳头发即有脱发 / 广泛脱发，伴有头皮炎症 |
| `irregularMenses` | 月经不调 | string，单选 | 无/不适用 / 偶有 / 频作 / 连续甚至闭经 |
| `menstruationDescription` | 月经情况描述 | string，单选 | 男性 / 正常 / 停经 / 延期 / 提前 / 血块 / 白带 / 量多 / 量少 / 其他 |

#### `zhpg.sdi` SLE患者损伤指数（SDI）

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `totalScore` | 总分 | string，数字 | 前端自动计算；未评估为 `""` |
| `assessDate` | 评估日期 | string，日期 | YYYY-MM-DD |
| `ocular` | 眼 | string[]，多选 | 任何白内障病史 / 视网膜病变或视神经萎缩 |
| `neuropsychiatric` | 神经精神系统 | string[]，多选 | 认知损害或严重精神病 / 癫痫样症状需要治疗6个月以上 / 颅神经或外周神经病（除外视神经） / 横贯性脊髓炎 / 脑血管意外病史 / 脑血管意外病史（多于1次） |
| `peripheralVascular` | 外周血管 | string[]，多选 | 跛行持续6个月 / 较小组织丧失 / 明显组织丧失（如手指或肢体） / 明显组织丧失（如手指或肢体）（多于1处） / 静脉血栓伴肿胀、溃疡或静脉瘀滞 |
| `gastrointestinal` | 消化系统 | string[]，多选 | 十二指肠以下肠、脾、肝或胆囊梗死 / 肠系膜功能不全 / 慢性腹膜炎 / 上消化道狭窄或手术病史 / 胆囊梗死或切除病史 / 胆囊梗死或切除病史（多于1处） |
| `renal` | 肾脏 | string[]，多选 | 肾小球滤过率<50% / 尿蛋白≥3.5g/24hr / 终末期肾脏病 |
| `pulmonary` | 肺部 | string[]，多选 | 肺动脉高压 / 肺纤维化 / 缩减肺 / 胸膜纤维化 / 肺梗死 |
| `musculoskeletal` | 骨骼肌肉系统 | string[]，多选 | 肌肉萎缩或无力 / 致畸性或浸蚀性关节炎 / 骨质疏松伴有骨折或椎骨压缩 / 无血管性坏死 / 无血管性坏死（多于1次） / 骨髓炎 |
| `skin` | 皮肤 | string[]，多选 | 慢性瘢痕样脱发 / 广泛粘膜瘢痕形成 / 皮肤溃疡持续6个月 |
| `cardiovascular` | 心血管系统 | string[]，多选 | 心绞痛或冠状动脉搭桥术后 / 心肌梗死病史 / 心肌梗死病史（多于1次） / 心肌病 / 胸膜病变 / 心包炎持续6个月或心包切除术后 |
| `other` | 其他 | string[]，多选 | 性腺早衰 / 糖尿病 / 恶性肿瘤 / 恶性肿瘤（多于1处） |

#### `zhpg.sf36` SF-36（9 页合成一个对象）

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `q1` | 1、总体来讲，您的健康状况是： | string，单选 | 非常好 / 很好 / 好 / 一般 / 差 |
| `q2` | 2、跟1年以前比您觉得自己的健康状况是： | string，单选 | 比1周前好多了 / 比1周前好一些 / 和1周前差不多 / 比1周前差多了 |
| `q3Item1` | （1）重体力活动（如跑步、搬重物、激烈运动等） | string，单选 | 是，有受限 / 是，稍受限 / 不，完全不 |
| `q3Item2` | （2）适度活动（如移桌子、扫地、做操等） | string，单选 | 是，有受限 / 是，稍受限 / 不，完全不 |
| `q3Item3` | （3）手提日杂用品（如买菜、购物等） | string，单选 | 是，有受限 / 是，稍受限 / 不，完全不 |
| `q3Item4` | （4）上数层楼梯 | string，单选 | 是，有受限 / 是，稍受限 / 不，完全不 |
| `q3Item5` | （5）上一层楼梯 | string，单选 | 是，有受限 / 是，稍受限 / 不，完全不 |
| `q3Item6` | （6）弯腰、下蹲或俯身 | string，单选 | 是，有受限 / 是，稍受限 / 不，完全不 |
| `q3Item7` | （7）步行一公里以上的路程 | string，单选 | 是，有受限 / 是，稍受限 / 不，完全不 |
| `q3Item8` | （8）步行几百米左右的路程 | string，单选 | 是，有受限 / 是，稍受限 / 不，完全不 |
| `q3Item9` | （9）步行约一百米的路程 | string，单选 | 是，有受限 / 是，稍受限 / 不，完全不 |
| `q3Item10` | （10）自己洗澡或穿衣 | string，单选 | 是，有受限 / 是，稍受限 / 不，完全不 |
| `q4Item1` | 减少了工作或其他活动的时间 | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q4Item2` | 本来想做的事情只能完成一部分 | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q4Item3` | 想要干的工作或活动种类受到限制 | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q4Item4` | 完成工作或其他活动有困难（如需额外努力） | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q5Item1` | 减少了工作或其他活动的时间 | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q5Item2` | 本来想做的事情只能完成一部分 | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q5Item3` | 做工作或其他活动不如平时仔细 | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q6` | 6、身体健康或情绪不好在多大程度上影响与家人、朋友、邻居或集体的正常社交活动？ | string，单选 | 根本没有影响 / 很少有影响 / 有中度影响 / 有较大影响 / 有极大影响 |
| `q7` | 7、过去1周有身体上的疼痛吗？ | string，单选 | 根本没有疼痛 / 有很轻微疼痛 / 有轻微疼痛 / 有中度疼痛 / 有严重疼痛 / 有很严重疼痛 |
| `q8` | 8、过去1周，身体上的疼痛影响您的正常工作吗？ | string，单选 | 完全没有影响 / 有一点影响 / 中等影响 / 影响很大 / 影响非常大 |
| `q9Item1` | （1）您觉得生活充实 | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q9Item2` | （2）您觉得精神非常紧张？ | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q9Item3` | （3）您感到垂头丧气，什么事都不能使您高兴起来？ | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q9Item4` | （4）您觉得心情宁静？ | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q9Item5` | （5）您精力充沛？ | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q9Item6` | （6）您的情绪低落，闷闷不乐？ | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q9Item7` | （7）您觉得筋疲力尽？ | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q9Item8` | （8）您感到快乐？ | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q9Item9` | （9）您感觉疲劳？ | string，单选 | 常常如此 / 大部分时间 / 有时 / 偶尔 / 没有此问题 |
| `q10` | 10、过去1周有多少时间因生理健康或情感问题限制社会活动（如走访亲友）？ | string，单选 | 所有的时间 / 大部分时间 / 一部分时间 / 小部分时间 / 没有此问题 |
| `q11Item1` | （1）我好像比别人容易生病 | string，单选 | 绝对正确 / 大部分正确 / 不能肯定 / 大部分错误 / 绝对错误 |
| `q11Item2` | （2）我跟我认识的人一样健康 | string，单选 | 绝对正确 / 大部分正确 / 不能肯定 / 大部分错误 / 绝对错误 |
| `q11Item3` | （3）我认为我的健康情况在变坏 | string，单选 | 绝对正确 / 大部分正确 / 不能肯定 / 大部分错误 / 绝对错误 |
| `q11Item4` | （4）我的健康情况非常好 | string，单选 | 绝对正确 / 大部分正确 / 不能肯定 / 大部分错误 / 绝对错误 |

#### `zhpg.lupusQol` 红斑狼疮病人生活质量问卷（LupusQoL）

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `assessDate` | 评分日期 | string，日期 | YYYY-MM-DD |
| `q1` | 1. 我做重体力活需要帮忙，比如家具布置、抹窗和/或装饰、移动家具 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q2` | 2. 我做中等体力活需要帮忙，比如吸尘、熨烫衣服、购物、清理浴室和厨房 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q3` | 3. 我做轻体力活需要帮忙，比如烹饪/准备饭菜、开罐头、打扫灰尘、梳头或维持个人清洁 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q4` | 4. 我无法如我所愿地处理日常事务，比如我的工作、照顾孩子以及家务 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q5` | 5. 我上楼梯有困难 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q6` | 6. 我失去了一些独立性 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q7` | 7. 我做事必须放慢速度 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q8` | 8. 我的睡眠规律被打乱 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q9` | 9. 狼疮引起的疼痛让我无法以我希望的方式进行活动 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q10` | 10. 受到的疼痛影响我的睡眠质量 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q11` | 11. 疼痛非常严重，限制了我的活动能力 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q12` | 12. 我会避免安排参加活动 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q13` | 13. 狼疮的不可预测性让我无法有效地安排生活 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q14` | 14. 狼疮状况每天都不同，因此很难承诺参与社交活动 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q15` | 15. 疼痛使我的性关系兴趣减低 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q16` | 16. 我对性没有兴趣 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q17` | 17. 我担心我的狼疮对密切关系的人有压力 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q18` | 18. 我担心会使密切关系的人担忧 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q19` | 19. 我觉得我是家人及朋友的负担 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q20` | 20. 过去四个星期我发现狼疮使我心怀怨恨 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q21` | 21. 非常厌烦，没什么能使我心情好转 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q22` | 22. 悲哀 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q23` | 23. 焦虑 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q24` | 24. 担忧 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q25` | 25. 缺乏自信 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q26` | 26. 狼疮对我外表的影响妨碍我享受生活 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q27` | 27. 外表改变（比如皮疹、消瘦/发胖）使我回避社交场合 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q28` | 28. 皮肤出疹让我觉得自己吸引力降低 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q29` | 29. 脱发让我觉得自己吸引力降低 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q30` | 30. 因治疗狼疮引起的发胖让我觉得自己吸引力降低 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q31` | 31. 我无法长时间集中注意力 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q32` | 32. 我觉得精疲力竭、懒散 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q33` | 33. 我不得不早睡 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |
| `q34` | 34. 我经常在早上觉得疲惫不堪 | string，单选 | 一直如此 / 大多数时间 / 很多时间 / 偶尔 / 从不 |

### `zysm` 中医舌脉

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `tongueQuality` | 舌质 | string[]，多选 | 淡红 / 淡白 / 红 / 绛 / 青紫 / 暗红 / 有瘀斑 |
| `tongueBody` | 舌体 | string[]，多选 | 正常 / 苍老 / 娇嫩 / 胖 / 瘦 / 点刺 / 裂纹 / 齿痕 |
| `tongueMotion` | 舌态 | string[]，多选 | 正常 / 痿软 / 强硬 / 歪斜 / 颤动 / 吐弄 / 短缩 |
| `coatingTexture` | 苔质 | string[]，多选 | 薄 / 厚 / 润 / 燥 / 腻 / 腐苔 / 剥（落） / 偏苔 / 全苔 / 真苔 / 假苔 |
| `coatingColor` | 苔色 | string[]，多选 | 薄白 / 厚白 / 淡黄 / 深黄 / 焦黄 / 灰黑 |
| `tongueImageUrl` | 上传舌图 | string，图片地址 |  |
| `floatingPulse` | 浮脉 | string[]，多选 | 浮 / 散 / 洪 / 濡 / 芤 / 革 |
| `deepPulse` | 沉脉 | string[]，多选 | 沉 / 伏 / 牢 / 弱 |
| `slowPulse` | 迟脉 | string[]，多选 | 迟 / 缓 / 涩 / 结 |
| `rapidPulse` | 数脉 | string[]，多选 | 数 / 疾 / 促 / 动 |
| `deficientPulse` | 虚脉 | string[]，多选 | 虚 / 细 / 微 / 短 / 代 |
| `excessPulse` | 实脉 | string[]，多选 | 实 / 滑 / 紧 / 长 / 弦 |

### `bzsz` 中医辨证施治

9 个证型各一个子对象，结构相同：`{ prescriptions, prescriptionImageUrl, finish }`。患者不符合的证型不会提交。任意一个证型保存后，模块 `finish` 即为 `true`。

| 子对象 | 证型 | `prescriptions`（string[]）取值 |
|---|---|---|
| `fengShiReBi` | 中医治疗方案 · 风湿热痹证 | 白虎桂枝汤 / 宣痹汤 / 大秦艽汤 |
| `yinXuNeiRe` | 中医治疗方案 · 阴虚内热证 | 青蒿鳖甲汤 / 六味地黄丸 / 知柏地黄丸 / 玉女煎 / 养阴清热凉血汤 / 青白赤丹汤 |
| `qiXueKuiXu` | 中医治疗方案 · 气血亏虚证 | 当归补血汤 / 八珍汤 / 归脾汤 |
| `reDuChiSheng` | 中医治疗方案 · 热毒炽盛证 | 犀角地黄汤 / 清瘟败毒饮 / 普济消毒饮 / 四妙勇安汤 |
| `yinXieLingXin` | 中医治疗方案 · 饮邪凌心证 | 苓桂术甘汤 |
| `tanReYuFei` | 中医治疗方案 · 痰热郁肺证 | 麻杏石甘汤 |
| `ganYuXueYu` | 中医治疗方案 · 肝郁血瘀证 | 四逆散 |
| `piShenYangXu` | 中医治疗方案 · 脾肾阳虚证 | 真武汤 / 济生肾气丸 |
| `fengTanNeiDong` | 中医治疗方案 · 风痰内动证 | 羚角钩藤汤 / 天麻钩藤饮 / 半夏白术天麻汤 |

### `zcy` 中成药用药记录

`zcy.records`：对象数组，一条用药记录一个对象，空记录不提交。

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `drugName` | 药物名称 | string，文本 |  |
| `startDate` | 用药开始日期（年/月/日） | string，日期 | YYYY-MM-DD |
| `endDate` | 用药结束日期（年/月/日） | string，日期 | YYYY-MM-DD |
| `singleDose` | 单次剂量 | string，文本 |  |
| `frequency` | 给药频率 | string，文本 |  |
| `remark` | 备注/治疗效果评价 | string，多行文本 |  |
| `ongoing` | 用药是否持续 | string，单选 | 是 / 否 |
| `prescriptionImageUrl` | 上传处方图 | string，图片地址 |  |

### `xy` 西药

`xy.records`：对象数组，一条用药记录一个对象，空记录不提交。

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `drugName` | 西药记录（记录通用名，复方制剂记录商品名） | string，文本 |  |
| `startDate` | 用药开始日期（年/月/日） | string，日期 | YYYY-MM-DD |
| `endDate` | 用药结束日期（年/月/日） | string，日期 | YYYY-MM-DD |
| `singleDose` | 单次剂量 | string，文本 |  |
| `frequency` | 给药频率 | string，文本 |  |
| `remark` | 备注/治疗效果评价 | string，多行文本 |  |
| `ongoing` | 用药是否持续 | string，单选 | 是 / 否 |
| `prescriptionImageUrl` | 上传处方图 | string，图片地址 |  |

### `jy` 检验


#### `jy.bloodRoutine` 检验 · 血常规

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查日期 | string，日期 | YYYY-MM-DD |
| `wbcResult` | 白细胞 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `wbc` | 白细胞 数值 | string，数字 | 10^9/L |
| `neutrophilResult` | 中性粒细胞 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `neutrophil` | 中性粒细胞 数值 | string，数字 | 10^9/L |
| `lymphocyteResult` | 淋巴细胞 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `lymphocyte` | 淋巴细胞 数值 | string，数字 | 10^9/L |
| `rbcResult` | 红细胞数 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `rbc` | 红细胞数 数值 | string，数字 | 10^12/L |
| `hemoglobinResult` | 血红蛋白 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `hemoglobin` | 血红蛋白 数值 | string，数字 | g/L |
| `plateletResult` | 血小板 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `platelet` | 血小板 数值 | string，数字 | 10^9/L |
| `hematocritResult` | 红细胞比容 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `hematocrit` | 红细胞比容 数值 | string，数字 | % |

#### `jy.urineRoutine` 检验 · 尿常规

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查日期 | string，日期 | YYYY-MM-DD |
| `rbcQualitativeResult` | 尿红细胞（定性） 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `rbcQualitative` | 尿红细胞（定性） 结果 | string，文本 |  |
| `rbcQuantitativeResult` | 尿红细胞（定量） 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `rbcQuantitative` | 尿红细胞（定量） 数值 | string，数字 | 个/µl |
| `dysmorphicRbcResult` | 异常形态红细胞 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `dysmorphicRbc` | 异常形态红细胞 数值 | string，数字 | 个/µl |
| `proteinQualitativeResult` | 尿蛋白（定性） 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `proteinQualitative` | 尿蛋白（定性） 结果 | string，文本 |  |
| `proteinQuantitativeResult` | 尿蛋白（定量） 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `proteinQuantitative` | 尿蛋白（定量） 数值 | string，数字 | g/L |
| `proteinCreatinineRatioResult` | 尿蛋白肌酐比 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `proteinCreatinineRatio` | 尿蛋白肌酐比 数值 | string，数字 |  |

#### `jy.urineProtein24h` 检验 · 24小时尿蛋白定量

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查日期 | string，日期 | YYYY-MM-DD |
| `urineProteinResult` | 24h尿蛋白定量 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `urineProtein` | 24h尿蛋白定量 数值 | string，数字 | mg/24h |

#### `jy.antibody` 检验 · 抗体检查

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `sampleDate` | 样本采集日期 | string，日期 | YYYY-MM-DD |
| `anaResult` | 1、抗核抗体（ANA）（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `anaNote` | 1、抗核抗体（ANA）：检查结果补充 | string，文本 |  |
| `dsDnaIfResult` | 2、抗双链DNA(ds-DNA)抗体(荧光法)（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `dsDnaIfNote` | 2、抗双链DNA(ds-DNA)抗体(荧光法)：检查结果补充 | string，文本 |  |
| `dsDnaElisaResult` | 3、抗双链DNA(ds-DNA)抗体(酶免法)（判定） | string，单选 | 未查 |
| `dsDnaElisa` | 3、抗双链DNA(ds-DNA)抗体(酶免法)：检查结果 | string，数字 | IU/ml |
| `smResult` | 4、抗Sm抗体（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `smNote` | 4、抗Sm抗体：检查结果补充 | string，文本 |  |
| `rnpResult` | 5、抗U1小核糖核蛋白抗体蛋白(RNP)抗体（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `rnpNote` | 5、抗U1小核糖核蛋白抗体蛋白(RNP)抗体：检查结果补充 | string，文本 |  |
| `ssaResult` | 6、抗SSA抗体（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `ssaNote` | 6、抗SSA抗体：检查结果补充 | string，文本 |  |
| `ssbResult` | 7、抗SSB抗体（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `ssbNote` | 7、抗SSB抗体：检查结果补充 | string，文本 |  |
| `rrnpResult` | 8、抗核糖体P蛋白(rRNP)抗体（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `rrnpNote` | 8、抗核糖体P蛋白(rRNP)抗体：检查结果补充 | string，文本 |  |
| `nucleosomeResult` | 9、抗核小体抗体（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `nucleosomeNote` | 9、抗核小体抗体：检查结果补充 | string，文本 |  |
| `histoneResult` | 10、抗组蛋白抗体(AHA)（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `histoneNote` | 10、抗组蛋白抗体(AHA)：检查结果补充 | string，文本 |  |
| `cardiolipinResult` | 11、抗心磷脂抗体(ACL)（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `cardiolipinNote` | 11、抗心磷脂抗体(ACL)：检查结果补充 | string，文本 |  |
| `beta2Gp1Result` | 12、抗β2糖蛋白1(β2-GP1)抗体（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `beta2Gp1Note` | 12、抗β2糖蛋白1(β2-GP1)抗体：检查结果补充 | string，文本 |  |
| `lupusAnticoagulantResult` | 13、狼疮抗凝物(LA)（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `lupusAnticoagulantNote` | 13、狼疮抗凝物(LA)：检查结果补充 | string，文本 |  |
| `coombsResult` | 14、抗人球蛋白(Coombs)试验（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `coombsNote` | 14、抗人球蛋白(Coombs)试验：检查结果补充 | string，文本 |  |
| `ancaResult` | 15、抗中性粒细胞胞浆抗体(ANCA)（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `ancaNote` | 15、抗中性粒细胞胞浆抗体(ANCA)：检查结果补充 | string，文本 |  |
| `ccpResult` | 16、抗环瓜氨酸多肽(CCP)抗体（判定） | string，单选 | 未查 / 阴性 / 阳性 |
| `ccpNote` | 16、抗环瓜氨酸多肽(CCP)抗体：检查结果补充 | string，文本 |  |
| `otherPositiveResult` | 17、其余阳性抗体（判定） | string，单选 | 未查 / 无 / 有 |
| `otherPositiveNote` | 17、其余阳性抗体：检查结果补充 | string，文本 |  |

#### `jy.lymphocyte` 检验 · 淋巴细胞检查

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `sampleDate` | 样本采集日期 | string，日期 | YYYY-MM-DD |
| `bcellPercentResult` | B细胞百分比（CD19+）（判定） | string，单选 | 未查 / 1 / 2 / 3 / 4 |
| `bcellPercent` | B细胞百分比（CD19+）：检测结果 | string，数字 | % |
| `bcellPercentUnit` | B细胞百分比（CD19+）：单位 | string，文本 |  |
| `bcellPercentRemark` | B细胞百分比（CD19+）：备注（判定结果为“3”时，请详细描述） | string，多行文本 |  |
| `bcellCountResult` | B细胞计数（CD19+）（判定） | string，单选 | 未查 / 1 / 2 / 3 / 4 |
| `bcellCount` | B细胞计数（CD19+）：检测结果 | string，数字 |  |
| `bcellCountUnit` | B细胞计数（CD19+）：单位 | string，文本 |  |
| `bcellCountRemark` | B细胞计数（CD19+）：备注（判定结果为“3”时，请详细描述） | string，多行文本 |  |
| `tcellCountResult` | T细胞计数（CD3）（判定） | string，单选 | 未查 / 1 / 2 / 3 / 4 |
| `tcellCount` | T细胞计数（CD3）：检测结果 | string，数字 |  |
| `tcellCountUnit` | T细胞计数（CD3）：单位 | string，文本 |  |
| `tcellCountRemark` | T细胞计数（CD3）：备注（判定结果为“3”时，请详细描述） | string，多行文本 |  |
| `cd4PercentResult` | T细胞百分比（CD4）（判定） | string，单选 | 未查 / 1 / 2 / 3 / 4 |
| `cd4Percent` | T细胞百分比（CD4）：检测结果 | string，数字 | % |
| `cd4PercentUnit` | T细胞百分比（CD4）：单位 | string，文本 |  |
| `cd4PercentRemark` | T细胞百分比（CD4）：备注（判定结果为“3”时，请详细描述） | string，多行文本 |  |
| `cd8PercentResult` | T细胞百分比（CD8）（判定） | string，单选 | 未查 / 1 / 2 / 3 / 4 |
| `cd8Percent` | T细胞百分比（CD8）：检测结果 | string，数字 | % |
| `cd8PercentUnit` | T细胞百分比（CD8）：单位 | string，文本 |  |
| `cd8PercentRemark` | T细胞百分比（CD8）：备注（判定结果为“3”时，请详细描述） | string，多行文本 |  |

#### `jy.complement` 检验 · 补体

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查日期 | string，日期 | YYYY-MM-DD |
| `c3Result` | 补体C3 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `c3` | 补体C3 数值 | string，数字 | g/L |
| `c4Result` | 补体C4 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `c4` | 补体C4 数值 | string，数字 | g/L |

#### `jy.inflammation` 检验 · 炎症指标

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查日期 | string，日期 | YYYY-MM-DD |
| `esrResult` | ESR 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `esr` | ESR 数值 | string，数字 | mm/h |
| `crpResult` | CRP 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `crp` | CRP 数值 | string，数字 | mg/L |
| `iggResult` | IgG 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `igg` | IgG 数值 | string，数字 | g/L |
| `igaResult` | IgA 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `iga` | IgA 数值 | string，数字 | g/L |
| `igmResult` | IgM 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `igm` | IgM 数值 | string，数字 | g/L |

#### `jy.biochemistry` 检验 · 血生化

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查日期 | string，日期 | YYYY-MM-DD |
| `altResult` | ALT 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `alt` | ALT 数值 | string，数字 | U/L |
| `astResult` | AST 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `ast` | AST 数值 | string，数字 | U/L |
| `alpResult` | ALP 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `alp` | ALP 数值 | string，数字 | U/L |
| `ggtResult` | GGT 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `ggt` | GGT 数值 | string，数字 | U/L |
| `albResult` | ALB 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `alb` | ALB 数值 | string，数字 | g/L |
| `tbilResult` | 总胆红素 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `tbil` | 总胆红素 数值 | string，数字 | μmol/L |
| `dbilResult` | 直接胆红素 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `dbil` | 直接胆红素 数值 | string，数字 | μmol/L |
| `crResult` | Cr 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `cr` | Cr 数值 | string，数字 | μmol/L |
| `bunResult` | BUN 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `bun` | BUN 数值 | string，数字 | mmol/L |
| `ureaResult` | Urea 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `urea` | Urea 数值 | string，数字 | mmol/L |
| `tpResult` | 总蛋白 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `tp` | 总蛋白 数值 | string，数字 | g/L |
| `agRatioResult` | 白球比 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `agRatio` | 白球比 数值 | string，数字 |  |
| `prealbuminResult` | 前白蛋白 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `prealbumin` | 前白蛋白 数值 | string，数字 | mg/L |
| `uaResult` | UA 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `ua` | UA 数值 | string，数字 | μmol/L |
| `calciumResult` | 钙 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `calcium` | 钙 数值 | string，数字 | mmol/L |
| `phosphorusResult` | 磷 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `phosphorus` | 磷 数值 | string，数字 | mmol/L |
| `tcResult` | 总胆固醇 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `tc` | 总胆固醇 数值 | string，数字 | mmol/L |
| `tgResult` | 甘油三酯 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `tg` | 甘油三酯 数值 | string，数字 | mmol/L |
| `hdlCResult` | HDL-C 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `hdlC` | HDL-C 数值 | string，数字 | mmol/L |
| `ldlCResult` | LDL-C 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `ldlC` | LDL-C 数值 | string，数字 | mmol/L |

#### `jy.cardiacEnzyme` 检验 · 心肌酶

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查日期 | string，日期 | YYYY-MM-DD |
| `ldhResult` | LDH 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `ldh` | LDH 数值 | string，数字 | U/L |
| `ckResult` | CK 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `ck` | CK 数值 | string，数字 | U/L |
| `ckMbResult` | CK-MB 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `ckMb` | CK-MB 数值 | string，数字 | U/L |

#### `jy.coagulation` 检验 · 凝血功能

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查日期 | string，日期 | YYYY-MM-DD |
| `ddimerResult` | D-Dimer 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `ddimer` | D-Dimer 数值 | string，数字 | mg/L FEU |
| `ptResult` | PT 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `pt` | PT 数值 | string，数字 | s |
| `apttResult` | APTT 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `aptt` | APTT 数值 | string，数字 | s |
| `ptInrResult` | PTINR 判定 | string，单选 | 未查 / 正常 / 异常 / 异常但无意义 |
| `ptInr` | PTINR 数值 | string，数字 |  |

#### `jy.tuberculosis` 检验 · 结核

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查日期 | string，日期 | YYYY-MM-DD |
| `ppdResult` | 1.PPD 判定 | string，单选 | 未查 / 阴性 / + / ++ / +++ / ++++ |
| `tbSpotResult` | 2.TB-SPOT 判定 | string，单选 | 未查 / 阴性 / 阳性 |

#### `jy.syphilis` 检验 · 梅毒螺旋体抗体（抗-TP）

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `sampleDate` | 采集日期 | string，日期 | YYYY-MM-DD |
| `antiTpResult` | 梅毒螺旋体抗体（抗-TP） 判定 | string，单选 | 未查 / 阴性 / 弱阳性 / 阳性 |

#### `jy.pregnancy` 检验 · 妊娠试验

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `sampleDate` | 样本采集日期 | string，日期 | YYYY-MM-DD |
| `testTypesResult` | 试验类型 判定 | string，单选 | 未查 |
| `testTypes` | 试验类型 | string[]，多选 | 尿妊娠，妊娠试验结果 / 血妊娠（人绒毛膜促性腺激素，HCG） / 不适用 |
| `urineResult` | 尿妊娠试验结果 判定 | string，单选 | 阴性 / 阳性 |
| `bloodValue` | 血妊娠检查值 | string，数字 | mIU/mL |
| `bloodResult` | 血妊娠试验结果 判定 | string，单选 | 阴性 / 阳性 |

### `fzjc` 辅助检查


#### `fzjc.chestCt` 辅助检查 · 胸部CT

整页勾「未查」时 `notChecked` 为 `true`（boolean），其余字段为空。

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查时间 | string，日期 | YYYY-MM-DD |
| `normal` | 正常 | string，单选 | 是 / 否 |
| `pericardialEffusion` | 提示心包积液 | string，单选 | 是 / 否 |
| `valveDisease` | 提示瓣膜病变 | string，单选 | 是 / 否 |
| `myocardialDisease` | 提示心肌病变 | string，单选 | 是 / 否 |
| `pulmonaryHypertension` | 提示肺动脉高压 | string，单选 | 是 / 否 |
| `ef` | EF | string，数字 | % |
| `trv` | TRV | string，数字 | m/s |
| `spap` | SPAP | string，数字 | mmHg |
| `other` | 其他（注明） | string，单选 | 是，具体描述 / 否 |
| `otherDetail` | 其他具体描述 | string，多行文本 |  |

#### `fzjc.chestXray` 辅助检查 · 胸部X线

整页勾「未查」时 `notChecked` 为 `true`（boolean），其余字段为空。

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查时间 | string，日期 | YYYY-MM-DD |
| `normal` | 正常 | string，单选 | 是 / 否 |
| `interstitialLung` | 提示肺间质病变 | string，单选 | 是 / 否 |
| `pulmonaryHypertension` | 提示肺动脉高压 | string，单选 | 是 / 否 |
| `pulmonaryInfiltration` | 提示肺部浸润影 | string，单选 | 是 / 否 |
| `pleurisy` | 提示胸膜炎 | string，单选 | 是 / 否 |
| `other` | 其他（注明） | string，单选 | 是，具体描述 / 否 |
| `otherDetail` | 其他具体描述 | string，多行文本 |  |

#### `fzjc.otherExam` 辅助检查 · 其他特殊检查

整页勾「未查」时 `notChecked` 为 `true`（boolean），其余字段为空。

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `checkDate` | 检查时间 | string，日期 | YYYY-MM-DD |
| `examNo` | 检查号 | string，文本 |  |
| `normal` | 正常 | string，单选 | 是 / 否，具体描述 |
| `detail` | 具体描述 | string，多行文本 |  |
| `examImageUrl` | 上传检查图 | string，图片地址 |  |

### `blsj` 不良事件

| 字段 | 含义 | 类型 | 取值 / 单位 |
|---|---|---|---|
| `eventName` | 不良事件名称 | string，文本 |  |
| `occurDate` | 发生时间 | string，日期 | YYYY-MM-DD |
| `severity` | 严重程度 | string，单选 | 1级 / 2级 / 3级 / 4级 |
| `feature` | 不良事件的特点 | string，单选 | 1.阵发性 / 2.持续性 / 3.其它 |
| `attackCount` | 发作次数 | string，数字 |  |
| `duration` | 持续时间 | string，文本 |  |
| `otherFeature` | 其他特点 | string，文本 |  |
| `drugAction` | 对研究用药采取的措施 | string，单选 | 1未采取措施 / 2研究药物减量 / 3研究药物暂停 / 4研究药物停用 / 5研究药物增量 / 6试验已结束 |
| `outcome` | 不良事件的转归 | string，单选 | 1.痊愈 / 2.恢复伴有后遗症 / 3.缓解 / 4.未痊愈 / 5.加重 / 6.死亡 |
| `otherDrugTherapy` | 其他药物治疗 | string，单选 | 否 / 是，请填写西药 |
| `sequela` | 后遗症 | string，多行文本 |  |
| `outcomeDate` | 不良事件转归时间 | string，日期 | YYYY-MM-DD |
| `causality` | 与研究药物的相关性 | string，单选 | 1肯定有关 / 2很可能有关 / 3可能有关 / 4可能无关 / 5肯定无关 |
| `seriousEvent` | 是否符合严重不良事件定义？ | string，单选 | 否 / 是 |
| `unexpectedEvent` | 是否符合非预期不良事件的定义？ | string，单选 | 否 / 是 |
| `description` | 不良事件描述 | string，多行文本 |  |
