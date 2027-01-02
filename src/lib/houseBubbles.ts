import type { Member } from "./lovelyHouse";

type Bilingual = readonly [zh: string, en: string];

const MOTION_BUBBLES: Record<string, Bilingual> = {
  sneak: ["借我抱一下~", "Borrowing this~"],
  chase: ["还我啦!!", "Give it back!"],
  fridge: ["找草莓蛋糕…", "Cake time…"],
  take: ["找到了!", "Found it!"],
  share: ["分我一口~", "Share a bite~"],
  snack: ["好甜~", "So sweet~"],
  full: ["吃饱啦~", "So full~"],
  tuck: ["又踢被子啦…", "Tucking in…"],
  sweep: ["扫干净~", "Tidy up~"],
  keys: ["♪ ♫", "♪ ♫"],
  dance: ["一起跳~", "Let's dance!"],
  sing: ["啦啦啦♪", "La la la♪"],
  rap: ["Yo! ♪", "Yo! ♪"],
  record: ["放这首~", "Spinning~"],
  hop: ["过关啦!", "Cleared!"],
  slump: ["差一点…", "So close…"],
  draw: ["画这里~", "Painting~"],
  show: ["快看新画!", "Look!"],
  admire: ["好好看!", "So pretty!"],
  water: ["喝水水~", "Watering~"],
  bloom: ["开花啦✿", "Bloomed✿"],
  pet: ["乖狗狗~", "Good pup~"],
  shy: ["嘿嘿…", "Hehe…"],
  sofa: ["软乎乎~", "So cozy~"],
  bounce: ["蹦蹦跳!", "Bouncy!"],
};

const MEMBER_GREETINGS: Record<Member, readonly Bilingual[]> = {
  navely: [
    ["今天也很元气!", "Feeling bright!"],
    ["蝴蝶结歪了吗?", "Bow look okay?"],
    ["来贴贴~", "Hey there~"],
  ],
  jeongvely: [
    ["房间很整洁吧~", "Nice and tidy~"],
    ["别忘了休息哦", "Take a break!"],
    ["被子都铺好啦", "Beds all made!"],
  ],
  movely: [
    ["想吃草莓蛋糕~", "Strawberry cake~"],
    ["一起跳舞吗!", "Dance with me!"],
    ["沙发好软呀", "Comfy sofa~"],
  ],
  savely: [
    ["抱枕最舒服了~", "Cozy cushion~"],
    ["嘿嘿，被你点到啦", "Hehe, hi~"],
    ["No Sana No Life!", "No Sana No Life!"],
  ],
  jively: [
    ["来听首黑胶吧♪", "Spin a record♪"],
    ["今天也要加油!", "You got this!"],
    ["想唱歌啦~", "Time to sing~"],
  ],
  mively: [
    ["差一关就通关了…", "One more level…"],
    ["一起打双人关吗?", "Player two?"],
    ["安静待会儿真好", "Peaceful vibes~"],
  ],
  davely: [
    ["弹一首给你听♪", "A tune for you♪"],
    ["发现镜头!", "Spotted!"],
    ["今天也很开心~", "Happy day~"],
  ],
  chaevely: [
    ["刚画完一幅画!", "Fresh painting!"],
    ["窗外风景真好", "Lovely view~"],
    ["草莓最棒啦!", "Strawberries!"],
  ],
  tzuvely: [
    ["小狗睡得好香~", "Sleepy pup~"],
    ["阳台的开花啦✿", "Flowers bloomed✿"],
    ["吹吹风真舒服", "Nice breeze~"],
  ],
};

export function getMotionBubble(motion: string, zh: boolean): string | null {
  const entry = MOTION_BUBBLES[motion];
  if (!entry) return null;
  return entry[zh ? 0 : 1];
}

export function getClickGreeting(
  member: Member,
  clickCount: number,
  zh: boolean,
): string {
  const list = MEMBER_GREETINGS[member];
  const entry = list[clickCount % list.length];
  return entry[zh ? 0 : 1];
}
