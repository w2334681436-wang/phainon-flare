// In-engine model viewer. Uses the same articulated actors as the combat scene.
import { foes, clamp, height } from './common.js';
export const archive = [
  [
    'hound',
    '猎群 · 近战',
    '猎袭体从高处疾奔而下。它们压低脑袋时会向前扑咬。',
    '往侧面闪开，待它落地后回身追刺。',
    2.64,
  ],
  [
    'guard',
    '黑潮 · 近战',
    '双角间有一道猩红的面缝。右肩抬起后，长刃会扫过前方。',
    '迎着刃口格反，或移动到它身后。',
    3.75,
  ],
  [
    'fly',
    '鸣响体 · 飞行',
    '双翼拍动时，中心火核会蓄出一枚追向你当前位置的火弹。',
    '横移躲避，或正对火弹格反。远处可用创世。',
    4.7,
  ],
  [
    'spider',
    '裂隙群落 · 突袭',
    '它们贴地绕行，擅长从侧面钻进剑下。',
    '别急着追。等它们聚拢后用回旋清场。',
    2.94,
  ],
  [
    'brute',
    '熔炉 · 重甲',
    '肩部覆盖着多层甲壳。它会用双臂砸地，短促的斩击很难打断它。',
    '在它蓄力时后撤，或在最后一瞬闪避。',
    5.9,
  ],
  [
    'mage',
    '司祭 · 远程',
    '咏咒者悬浮于尘埃中，背后的轮盘能在你脚下写下火印。',
    '看到火印立刻移动。火印落下前，格挡无法阻止爆炸。',
    4.7,
  ],
  [
    'boss',
    '终章 · 三阶段',
    '绝灭大君焚风。面容隐没在白色兜帽里。白洞展开时，他会瞬移至身侧挥剑，再放出成排的白色剑气。',
    '白洞蓄力时逆着引力跑出 16 米爆破圈。地面拼刀获胜后，趁他跪地时反击。',
    8.51,
  ],
  [
    'baseBlade',
    '白厄　/　常态',
    '金色护手环绕空心日轮，深蓝剑脊向两侧渐次过渡到银白刃缘。',
    '长按连斩，挥出的蓝金剑光会随五段动作改变角度。',
    1.72,
  ],
  [
    'sunBlade',
    '卡厄斯兰那　/　神厄',
    '变身后日轮亮起，剑身裂成相互咬合的两道锋面，金色碎刃沿着暗色脊线浮动。',
    '在空中连续挥击可以延缓下落，并向前方释放金色剑气。',
    1.89,
  ],
];
export function archivePage(index,autoSpin=true) {
  const [type, mark, story, tip] = archive[index],
    sword = index >= 7,
    f = foes[type] || { name: index === 7 ? '常态之剑' : '神厄之剑' };
  return (
    '<section class="overlay archive"><div class="orbit" aria-label="拖动旋转模型"></div><div class="bookText"><small>' +
    (sword ? '双形态图鉴' : '黑潮图鉴') +
    '　/　0' +
    (index + 1) +
    '　—　09</small><h2>' +
    f.name +
    '</h2><b>' +
    mark +
    '</b><p>' +
    story +
    '</p><p><em>' +
    (sword ? '动作' : '应对') +
    '</em>' +
    tip +
    '</p><section class="archiveTools"><button class="ghost" data-a="blades">' +
    (sword ? '查看敌人' : '双形态图鉴') +
    '</button>' +
    (sword ? '<button class="ghost" id="detail" data-a="detail">查看手甲</button>' : '') +
    '</section><nav><button class="icon" data-a="prev" aria-label="上一个">‹</button><span>拖动旋转模型</span><button class="icon" data-a="next" aria-label="下一个">›</button></nav></div><div class="axis"><button data-a="front">回正</button><button data-a="spin">'+(autoSpin?'暂停旋转':'自动旋转')+'</button></div><button class="icon exit" data-a="back" aria-label="返回">×</button></section>'
  );
}
export function display(game, index) {
  game.menu();
  game.mobs = [];
  if (index >= 7) {
    game.previewSword = { divine: index === 8, spin: 0, detail: false };
    return;
  }
  let a = (game.preview = game.add(archive[index][0], 0, -2));
  a.born = 3;
  a.face = 0;
  a.preview = true;
  a.regal = a.type==='boss';
  a.seed = .817;
  a.y = height(0, -2);
}
export function posePreview(game, ui, aspect, dt) {
  let a = game.preview,
    p = game.p,
    pr = aspect <= 1;
  if (game.previewSword) {
    if(ui.autoSpin && !ui.drag) ui.spin += dt * 0.36;
    game.previewSword.spin = ui.spin;
    p.x = 0;
    p.y = 1.37;
    p.z = 3.65;
    p.yaw = Math.PI * 0.77;
    p.pitch = 0.115;
    return;
  }
  const d = archive[ui.entry][4]*(pr ? Math.max(1.54,(a.regal?.866:.77)/aspect) : Math.max(1,(a.regal?1.55:1.48)/aspect));
  const f = a.k.h;
  if(ui.autoSpin && !ui.drag) ui.spin += dt * 0.274;
  a.face = ui.spin;
  a.moving = ui.autoSpin ? .221 : 0;
  a.step = game.clock * 4.5;
  const v=game.clock%5;
  a.tell = a.regal||!ui.autoSpin||v<2.6||v>=3.58 ? 0 : clamp((v-2.6)/.98);
  a.strike = a.regal||!ui.autoSpin||v<3.58 ? 0 : clamp(1-(v-3.58)*2.42);
  a.y = height(a.x, a.z)+.065;
  p.x = a.regal ? (.32 + .86*clamp((1.82-aspect)*.98))*Math.cos(ui.spin) : .26*(a.type==='guard')*Math.cos(ui.spin);
  p.z = a.z+d;
  p.y = a.y + (a.regal?3.82:f*.535+(a.type==='fly'?1.21:a.type==='mage'?.33:a.type==='hound'?-.064:.05));
  p.pitch = 0;
  p.yaw = 0;
}
