# 共用实体、伤害与 Buff 调参

基础数值统一在 `packages/contracts/src/entity-attributes.ts`。伙伴在主页、扭蛋、小游戏、页面战斗中使用相同的最大血量；物件也用同一伤害单位。每个物理区域各有独立的实例状态，禁止跨框命中。

## 角色属性

| 伙伴 | 代码名     | 所有场景的最大 HP | 默认受伤系数 |
| ---- | ---------- | ----------------: | -----------: |
| 小叶 | sprout     |              3500 |          0.7 |
| 布丁 | pudding    |              2600 |            1 |
| 小焰 | ember      |              3000 |          0.8 |
| 绵绵 | cloud      |             24000 |          1.4 |
| 团团 | pebble     |              3800 |          0.2 |
| 圆圆 | tide       |              3600 |          0.2 |
| 蘑菇 | moss       |              2800 |            1 |
| 莓莓 | plum       |              2500 |            1 |
| 星仔 | comet      |              2000 |          0.9 |
| 橘灯 | lantern    |              2900 |          0.9 |
| 小电 | calculator |              6000 |          0.5 |

- 修改 `companionAttributes` 即可；`companionCatalog.hp` 和原战斗模块只是读取／转导这份配置，不再保存第二套数值。
- `sceneProtection` 定义主页、扭蛋、框外遭遇中小叶的默认无敌来源；小游戏框内不授予。无敌是角色实例的保护状态，不是超高血量或防御为零。
- 血量属实例：扭蛋保存、小游戏换场景重生、页面战斗本地死亡，互不污染。

## 动态防御与 Buff

最终系数 = clamp(默认系数 × 当前各 Buff 倍率, **0.1, 10**)。每次伤害实时取值，目前不按攻击类型区分。回血不乘这个系数。

| Buff                 | 倍率 | 持续时间 | 附加效果                                        |
| -------------------- | ---: | -------: | ----------------------------------------------- |
| 燃烧 burning         |  1.1 |   4500ms | 基础 18 HP/秒；少量绕身火星，伤害也经过实时防御 |
| 余荫 verdant         |  0.5 |   3500ms | 绿盾结束立即施加，绿色光辉                      |
| 电击易伤 electrified |  1.2 |  18000ms | 仅前 1050ms 复用原电击特效，其余时间无新增特效  |

- 配置入口 `buffAttributes`。同一种 Buff 刷新时长，不叠层；不同种类相乘，最终限制范围。
- 喷火触发率按接触时间计算：每秒风险率 0.15，概率为 `1-exp(-风险率×接触秒数)`，避免每帧掷骰导致高帧率更容易燃烧。
- 普通电击命中后触发率 5%，判定在 Buff 模块；盾挡住就不触发。池塘演出三发是明确的强制触发例外。
- 燃烧按有效时间积分，到期不补算整帧伤害；整数存档保留小数累计余量，避免逐帧取整放大持续伤害。
- `features/entities/buffs.ts` 管时长、概率、倍率、持续伤害与电击表现生命周期；`buff-paint.ts` 管绘制，粒子位置解析生成、有上限、不创建计时器。离开／销毁时清理，停止武器不会清除目标已经获得的 Buff。

## 技能、防护与工具

`skillDamage`（防御前）：water=8，seeker=100，starstorm=15，laser=100，flame=70，dash=150，dash-finish=500，wave=1000，electric-burst=60，scan=70，death-wave=800。

- water 每颗命中；seeker 普通追踪星；starstorm 密集星；laser 每束对同一目标每320ms；flame 每秒；dash 单次撞击；dash-finish 连撞终击；wave 星仔冲击波；electric-burst／scan 每发；death-wave 小电死亡波，每个敌人一次。
- `companions/combat/shields.ts`：绿盾回血120/秒、持续2600ms、最多312HP；不超满血、不复活。盾在结束时施加余荫。替换盾不额外触发余荫，换场景／销毁不凭空发 Buff。
- `companions/combat/model.ts`：`combatCooldowns` 调冷却，`combatKnockback` 调击退。盾同时挡伤害与击退；防御系数只改伤害。
- 工具 `toolDamage`：hammer=180，softHammer=100，bomb=640，laser=55，cut=240，heatedCut=230，heatBonus=110。炸弹还乘力度与距离衰减。普通物件切割的几何拆分、灯绳断裂仍是结构行为，保留原表现。

## 物件与碰撞

- `materialAttributes` 集中材质初始 HP 和撞击阈值；`objectHealth` 集中扭蛋景物、机器及特殊玩具。普通材质：candy=180HP，glass=90HP，rubber=800HP，wood=240HP，jelly=800HP，clay=1200HP，foam=900HP，superball=1400HP，ice=200HP，brick=650HP，cloth=150HP，sand=220HP，ceramic=150HP，stone=1000HP，cloud=900HP。
- 扭蛋房屋1000、树900、花400、机器1800。主页固定场景的各件尺寸／耐久覆盖值位于 `plaza/world/scenes.ts` 及对应 director 的物件配置中，已迁移到相同单位。
- 共用 `impactDamage`：去掉显示缩放，以来源与目标的相对质量修正撞速，再减材质阈值，乘 0.18，单次上限 140；低于 5 不造成伤害。小碎片不能凭高速等同大物体。人物用 companion 阈值210，不使用橡胶物件阈值。
- 固定地形、边界及纯装饰不必注册生命。可破坏物件与伙伴通过同一 `EntityDamage` 扣血；生命为零后由所属世界执行死亡／碎裂，保留材质碎片、气球无碎片、机器爆炸等差异。
- 技能可接收 `BattleSpace.objects` 中的中立物件目标，不分配 AI。激光会命中前方物件并被挡住，物件被摧毁后光束可继续到后方伙伴；电弹也查询这些目标。

## 入口与生命周期

`features/entities/damage.ts` 是唯一扣血、回血、防御结算；绑定已有实体的 HP 字段，不另存副本。`protection.ts` 管按来源授予、到期、撤销的无敌。原 `combat/vitality.ts`、`statuses.ts` 保留导出名称，均指向共用实现。

新区域接入：创建一个 `EntityDamage`；创建实体时 `bind(id, 实体, {maxHp, defense, kind})`；命中调用 `apply`，每步用毫秒时钟调用 `step`；渲染调用 `paintEntityBuffs`，移除调用 `forget`，销毁调用 `clear`。伙伴可用 `ensure(id, kind)` 创建；物理实体应绑定原对象。纯表演可省略生命模块或关闭 enabled，保留 Buff 表现而跳过生命结算。

真实战斗普通攻击淡出650ms；死亡蓝波持续1700ms，最多保留两场收尾。无敌／护盾仍生效。见 `combat/aftermath-timing.ts`。

## 存档迁移

扭蛋 `vitalityVersion=4`。旧 v1／v2 的伙伴、物件和机器按剩余比例一次性迁移；v3 只转换伙伴血量，物件和机器保持原样。0血不复活；前后状态先归一版本，再校验不能凭空加血。历史血量表只用于读旧存档，不是当前调参入口。之后调整最大血量需要同步保留对应版本的迁移基准；防御和技能伤害无须存档迁移。主页内存快照使用已保存的 maxHp 换算比例。Buff 与临时无敌不由客户端存档声明。

页面边界接触由 `entities/contact-damage.ts` 结算，和页面战斗共用同一个生命实例；测量反弹前的法向速度，保留切向滑行，220ms接触冷却。普通物理伤害已降低，技能和高级工具保持独立数值。主页试玩区直接使用小游戏的材质耐久、伙伴属性与碰撞伤害，不再永久无敌；蘑菇死亡后，在每2秒的自动补充中有25%机会重新出现，存活时不重复生成。
