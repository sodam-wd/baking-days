import type { DialogueLine, Expression, SmallTalk, SpecialDialogue } from '../contracts/types';

/**
 * 손님 대사 (문구 전부 임시 — 사용자 미확정).
 * - SmallTalk: 주문 중 짧은 대화. 타이머 유지(확정). 방문 유형 purchase/daily/personal.
 *   호감도 단계(minAffinity 0/12/30/55)에 따라 첫 만남 → 일상 → 개인 이야기로 방문 목적이 변한다(확정 방향).
 * - SpecialDialogue: 판매 후 대화 요청 → 신규 유입 정지 → 대기열 처리 → 대화(확정).
 *   1편 선택지가 flag 를 세팅하고, 2편은 requiresFlag 로 버전이 갈린다.
 * - 서아: 정체(온라인 활동 관련)를 절대 드러내지 않는다(확정). data.test.ts 에서 금지어 검사.
 */

const c = (text: string, expression: Expression = 'neutral'): DialogueLine => ({ speaker: 'customer', text, expression });
const p = (text: string): DialogueLine => ({ speaker: 'player', text });
const n = (text: string): DialogueLine => ({ speaker: 'narration', text });

// ───────────────────────── SmallTalk ─────────────────────────
export const SMALL_TALKS: SmallTalk[] = [
  // 일반 손님
  { id: 'gen_p1', customerId: 'general', visitType: 'purchase', minAffinity: 0, lines: [c('오늘 날씨 꽤 쌀쌀하네요.'), p('따끈할 때 드시면 딱 좋아요.')] },
  { id: 'gen_p2', customerId: 'general', visitType: 'purchase', minAffinity: 0, lines: [c('지나가다 냄새가 너무 좋아서 왔어요.', 'happy')] },
  { id: 'gen_p3', customerId: 'general', visitType: 'purchase', minAffinity: 0, lines: [c('집에 가는 길에 가족들 주려고요.')] },
  { id: 'gen_d1', customerId: 'general', visitType: 'daily', minAffinity: 0, lines: [c('여기 생긴 지 얼마 안 됐죠? 자주 올게요.', 'happy')] },
  { id: 'gen_d2', customerId: 'general', visitType: 'daily', minAffinity: 0, lines: [c('붕어빵은 역시 겨울이죠.'), p('맞아요, 손 녹이기에도 좋고요.')] },

  // 하은 (초등학생)
  { id: 'haeun_p1', customerId: 'haeun', visitType: 'purchase', minAffinity: 0, lines: [c('저… 용돈 모아서 왔어요!', 'happy'), p('어서 와. 뭐 먹고 싶어?')] },
  { id: 'haeun_p2', customerId: 'haeun', visitType: 'purchase', minAffinity: 0, lines: [c('엄마가 슈크림 맛이 제일 맛있대요.')] },
  { id: 'haeun_d1', customerId: 'haeun', visitType: 'daily', minAffinity: 12, lines: [c('사장님! 오늘 받아쓰기 백 점 맞았어요!', 'happy'), p('우와, 대단한데? 축하해!')] },
  { id: 'haeun_d2', customerId: 'haeun', visitType: 'daily', minAffinity: 12, lines: [c('학원 가기 전에 하나만 먹고 갈래요.'), c('붕어빵은 꼬리부터 먹어야 맛있어요.', 'happy')] },
  { id: 'haeun_r1', customerId: 'haeun', visitType: 'personal', minAffinity: 30, lines: [c('동생이 생긴대요. 저 언니 되는 거예요!', 'surprised'), p('정말? 좋은 언니가 되겠다.')] },
  { id: 'haeun_r2', customerId: 'haeun', visitType: 'personal', minAffinity: 30, requiresFlag: 'haeun_s1_brave', lines: [c('발표 연습 계속 하고 있어요. 이제 덜 떨려요!', 'happy')] },
  { id: 'haeun_r3', customerId: 'haeun', visitType: 'personal', minAffinity: 30, requiresFlag: 'haeun_s1_comfort', lines: [c('사장님 말대로 친구한테 먼저 말 걸어 봤어요.'), c('그랬더니 같이 놀재요!', 'happy')] },

  // 순자 (동네 할머니)
  { id: 'sunja_p1', customerId: 'sunja', visitType: 'purchase', minAffinity: 0, lines: [c('아이고, 새로 연 집이구먼. 팥 들은 걸로 줘요.'), p('네, 할머니. 금방 구워 드릴게요.')] },
  { id: 'sunja_p2', customerId: 'sunja', visitType: 'purchase', minAffinity: 0, lines: [c('천천히 해요. 늙은이는 시간이 많아.', 'happy')] },
  { id: 'sunja_d1', customerId: 'sunja', visitType: 'daily', minAffinity: 12, lines: [c('오늘은 경로당 친구들 갖다 주려고.'), c('다들 여기 붕어빵 맛있다고 난리여.', 'happy')] },
  { id: 'sunja_d2', customerId: 'sunja', visitType: 'daily', minAffinity: 12, lines: [c('밥은 먹고 장사하는 거지? 젊을 때 몸 챙겨야 해.'), p('네, 할머니 덕분에 챙겨 먹어요.')] },
  { id: 'sunja_r1', customerId: 'sunja', visitType: 'personal', minAffinity: 30, lines: [c('우리 영감도 붕어빵을 참 좋아했는데…', 'sad'), c('이 냄새 맡으면 그 양반 생각이 나.')] },
  { id: 'sunja_r2', customerId: 'sunja', visitType: 'personal', minAffinity: 30, requiresFlag: 'sunja_s1_listen', lines: [c('지난번에 얘기 들어줘서 고마웠어.', 'happy'), c('요새는 아침마다 산책도 해.')] },

  // 도윤 (고등학생)
  { id: 'doyun_p1', customerId: 'doyun', visitType: 'purchase', minAffinity: 0, lines: [c('야자 전에 빨리 먹고 들어가야 돼요.'), p('최대한 빨리 해 줄게.')] },
  { id: 'doyun_p2', customerId: 'doyun', visitType: 'purchase', minAffinity: 0, lines: [c('친구들 거까지 사 가는 거예요.')] },
  { id: 'doyun_d1', customerId: 'doyun', visitType: 'daily', minAffinity: 12, lines: [c('모의고사 끝났어요… 망한 것 같아요.', 'sad'), p('수고했어. 오늘은 맛있는 거 먹고 쉬어.')] },
  { id: 'doyun_d2', customerId: 'doyun', visitType: 'daily', minAffinity: 12, lines: [c('여기 오면 이상하게 마음이 편해요.'), c('붕어빵 굽는 소리가 좋아요.', 'happy')] },
  { id: 'doyun_r1', customerId: 'doyun', visitType: 'personal', minAffinity: 30, lines: [c('사실 요리 쪽 공부해 보고 싶어요. 아직 아무한테도 말 못 했지만.')] },
  { id: 'doyun_r2', customerId: 'doyun', visitType: 'personal', minAffinity: 30, requiresFlag: 'doyun_s1_dream', lines: [c('조리 학원 상담 받아 봤어요!', 'happy'), c('부모님께도 조금씩 얘기해 보려고요.')] },
  { id: 'doyun_r3', customerId: 'doyun', visitType: 'personal', minAffinity: 30, requiresFlag: 'doyun_s1_study', lines: [c('공부도 해 보니까 생각보다 할 만해요.'), c('일단 성적 올리고 다시 고민해 볼래요.')] },

  // 서아 (단골 손님) — 정체 비공개
  { id: 'seoa_p1', customerId: 'seoa', visitType: 'purchase', minAffinity: 0, lines: [c('와, 모양이 정말 예쁘게 나왔네요.', 'surprised'), c('하나는 지금 먹고, 하나는 포장해 주세요.')] },
  { id: 'seoa_p2', customerId: 'seoa', visitType: 'purchase', minAffinity: 0, lines: [c('여기 슈크림 맛있다고 들어서 와 봤어요.', 'happy')] },
  { id: 'seoa_d1', customerId: 'seoa', visitType: 'daily', minAffinity: 12, lines: [c('사장님 붕어빵은 바삭한 테두리가 예술이에요.', 'happy'), p('고마워요. 그 부분 신경 많이 써요.')] },
  { id: 'seoa_d2', customerId: 'seoa', visitType: 'daily', minAffinity: 12, lines: [c('요즘 맛있는 가게들을 다니면서 기록하고 있어요.'), c('여기는 제 수첩 맨 앞장이에요.', 'happy')] },
  { id: 'seoa_r1', customerId: 'seoa', visitType: 'personal', minAffinity: 30, lines: [c('저는 좋아하는 걸 좋아한다고 말하는 게 좋아요.'), c('그래서 자꾸 여기 얘기를 하게 되네요.', 'happy')] },
  { id: 'seoa_r2', customerId: 'seoa', visitType: 'personal', minAffinity: 30, requiresFlag: 'seoa_s1_secret', lines: [c('제가 무슨 일 하는지는… 아직 비밀이에요.', 'happy'), p('괜찮아요. 붕어빵 맛있게 먹어 주면 그걸로 충분해요.')] },

  // 유진 (대학생)
  { id: 'yujin_p1', customerId: 'yujin', visitType: 'purchase', minAffinity: 0, lines: [c('과제하다가 당 떨어져서 왔어요…', 'sad')] },
  { id: 'yujin_p2', customerId: 'yujin', visitType: 'purchase', minAffinity: 0, lines: [c('동아리방에 사 가려고요. 많이 주세요!', 'happy')] },
  { id: 'yujin_d1', customerId: 'yujin', visitType: 'daily', minAffinity: 12, lines: [c('기말고사 기간이라 밤을 새웠어요.'), p('붕어빵 먹고 힘내요.')] },
  { id: 'yujin_d2', customerId: 'yujin', visitType: 'daily', minAffinity: 12, lines: [c('여기 오는 길이 제 산책 코스예요.', 'happy')] },
  { id: 'yujin_r1', customerId: 'yujin', visitType: 'personal', minAffinity: 30, lines: [c('졸업하면 뭘 해야 할지 아직 모르겠어요.', 'sad'), p('천천히 찾아도 괜찮아요.')] },
  { id: 'yujin_r2', customerId: 'yujin', visitType: 'personal', minAffinity: 30, requiresFlag: 'yujin_s1_home', lines: [c('주말에 본가 다녀왔어요. 엄마가 붕어빵 맛있다고 하셨어요!', 'happy')] },

  // 단골 회사원 (이름 미정, regular_other)
  { id: 'rother_p1', customerId: 'regular_other', visitType: 'purchase', minAffinity: 0, lines: [c('회의 들어가기 전이라… 빨리 부탁드려요.')] },
  { id: 'rother_p2', customerId: 'regular_other', visitType: 'purchase', minAffinity: 0, lines: [c('팀 간식이에요. 영수증은 괜찮아요.')] },
  { id: 'rother_d1', customerId: 'regular_other', visitType: 'daily', minAffinity: 12, lines: [c('오늘도 야근이에요. 이게 저녁이네요.', 'sad'), p('하나 더 드릴 테니 꼭 챙겨 드세요.')] },
  { id: 'rother_d2', customerId: 'regular_other', visitType: 'daily', minAffinity: 12, lines: [c('팀원들이 여기 붕어빵 사 오면 좋아해요.', 'happy')] },
  { id: 'rother_r1', customerId: 'regular_other', visitType: 'personal', minAffinity: 30, lines: [c('사장님은 이 일 시작할 때 무섭지 않으셨어요?'), c('저도 언젠가 제 일을 해 보고 싶어서요.')] },
  { id: 'rother_r2', customerId: 'regular_other', visitType: 'personal', minAffinity: 30, requiresFlag: 'rother_s1_rest', lines: [c('지난주에 처음으로 연차 내고 푹 쉬었어요.', 'happy'), c('세상이 안 무너지더라고요.')] },
];

// ───────────────────────── SpecialDialogue ─────────────────────────
export const SPECIAL_DIALOGUES: SpecialDialogue[] = [
  // 하은
  {
    id: 'haeun_s1', customerId: 'haeun', minAffinity: 10, minStage: 1, once: true,
    intro: [
      n('손님이 모두 돌아가자, 하은이가 쭈뼛쭈뼛 카운터 앞에 선다.'),
      c('사장님… 저 내일 반에서 발표해야 하는데요.', 'sad'),
      c('사람들 앞에 서면 목소리가 안 나와요.', 'sad'),
    ],
    choices: [
      { id: 'haeun_s1_a', text: '붕어빵 굽는 것처럼, 처음엔 다 떨려. 한 번 연습해 볼까?', affinityDelta: 6, setsFlag: 'haeun_s1_brave',
        reply: [c('정말요? 사장님도 처음엔 떨렸어요?', 'surprised'), p('그럼. 첫날엔 다 태웠는걸.'), c('헤헤, 그럼 저도 해 볼래요!', 'happy')] },
      { id: 'haeun_s1_b', text: '잘 못해도 괜찮아. 친구들도 다 비슷할 거야.', affinityDelta: 4, setsFlag: 'haeun_s1_comfort',
        reply: [c('친구들도요…?'), c('그럼 내일 짝꿍한테 먼저 물어볼래요.', 'happy')] },
      { id: 'haeun_s1_c', text: '발표 끝나면 붕어빵 하나 서비스로 줄게!', affinityDelta: 2,
        reply: [c('진짜요? 약속이에요!', 'happy')] },
    ],
  },
  {
    id: 'haeun_s2_brave', customerId: 'haeun', minAffinity: 35, minStage: 1, requiresFlag: 'haeun_s1_brave', once: true,
    intro: [c('사장님! 저 발표 잘했어요! 선생님이 칭찬해 주셨어요!', 'happy'), c('그래서… 이거 드리려고 왔어요.'), n('하은이가 서툰 그림이 그려진 카드를 내민다. 붕어빵 가게와 웃는 사장님.')],
    choices: [
      { id: 'haeun_s2_brave_a', text: '고마워! 가게에 붙여 둘게.', affinityDelta: 6, setsFlag: 'haeun_card_shown',
        reply: [c('정말요? 와, 제 그림이 가게에 걸린다!', 'happy')] },
      { id: 'haeun_s2_brave_b', text: '하은이가 용기 낸 게 제일 멋있다.', affinityDelta: 5,
        reply: [c('헤헤… 다음엔 더 큰 무대에서도 할 수 있을 것 같아요.', 'happy')] },
    ],
  },
  {
    id: 'haeun_s2_comfort', customerId: 'haeun', minAffinity: 35, minStage: 1, requiresFlag: 'haeun_s1_comfort', once: true,
    intro: [c('사장님, 이 친구 지수예요! 같이 왔어요.', 'happy'), c('지수도 발표할 때 떨렸대요. 저만 그런 게 아니었어요.')],
    choices: [
      { id: 'haeun_s2_comfort_a', text: '반가워, 지수야! 둘이 나눠 먹으라고 하나 더 줄게.', affinityDelta: 6, setsFlag: 'haeun_friend',
        reply: [c('우와! 지수야, 여기 사장님 진짜 좋지?', 'happy')] },
      { id: 'haeun_s2_comfort_b', text: '좋은 친구가 생겼구나. 다음에도 같이 와.', affinityDelta: 4,
        reply: [c('네! 매일매일 올 거예요!', 'happy')] },
    ],
  },

  // 순자
  {
    id: 'sunja_s1', customerId: 'sunja', minAffinity: 10, minStage: 1, once: true,
    intro: [n('가게가 조용해지자 순자 할머니가 천천히 의자에 앉는다.'), c('이 골목에서 오십 년을 살았어.'), c('예전엔 저 모퉁이에 붕어빵 아저씨가 있었지. 우리 영감이랑 자주 사 먹었는데.', 'sad')],
    choices: [
      { id: 'sunja_s1_a', text: '그때 이야기 더 들려주세요.', affinityDelta: 6, setsFlag: 'sunja_s1_listen',
        reply: [c('허허, 이런 얘기 들어주는 사람이 다 있네.', 'happy'), c('그 양반은 꼭 꼬리부터 먹었어. 바삭한 데가 좋다고.'), n('할머니는 한참을 웃으며 옛 골목 이야기를 했다.')] },
      { id: 'sunja_s1_b', text: '그 아저씨 맛에 지지 않게 구워 볼게요.', affinityDelta: 4, setsFlag: 'sunja_s1_promise',
        reply: [c('아이고, 기특하기도 하지.', 'happy'), c('그럼 내가 매일 와서 맛을 봐 줘야겠네.')] },
    ],
  },
  {
    id: 'sunja_s2_listen', customerId: 'sunja', minAffinity: 35, minStage: 1, requiresFlag: 'sunja_s1_listen', once: true,
    intro: [c('오늘은 이거 주려고 왔어.'), n('할머니가 보자기에 싼 낡은 사진 한 장을 꺼낸다. 젊은 부부가 붕어빵을 들고 웃고 있다.'), c('그 모퉁이 가게 앞이야. 자네 가게 보니까 생각이 나서.')],
    choices: [
      { id: 'sunja_s2_listen_a', text: '두 분 정말 행복해 보이세요.', affinityDelta: 6, setsFlag: 'sunja_photo',
        reply: [c('그랬지. 행복했어.', 'happy'), c('요샌 자네 덕에 또 웃을 일이 생겼고.', 'happy')] },
      { id: 'sunja_s2_listen_b', text: '오늘은 제가 할머니께 붕어빵 대접할게요.', affinityDelta: 5,
        reply: [c('아이고, 장사하는 사람이 그러면 못 써. …그래도 고맙네.', 'happy')] },
    ],
  },
  {
    id: 'sunja_s2_promise', customerId: 'sunja', minAffinity: 35, minStage: 1, requiresFlag: 'sunja_s1_promise', once: true,
    intro: [c('자네, 약속 지켰구먼.'), c('어제 먹은 거, 그 옛날 맛이랑 똑같았어.', 'happy')],
    choices: [
      { id: 'sunja_s2_promise_a', text: '할머니가 매일 맛봐 주신 덕분이에요.', affinityDelta: 6, setsFlag: 'sunja_taster',
        reply: [c('말도 예쁘게 하네. 경로당에 소문 다 내 놨어.', 'happy')] },
      { id: 'sunja_s2_promise_b', text: '아직 멀었어요. 더 맛있게 만들게요.', affinityDelta: 4,
        reply: [c('그 마음이면 됐어. 욕심은 천천히 내.')] },
    ],
  },

  // 도윤
  {
    id: 'doyun_s1', customerId: 'doyun', minAffinity: 10, minStage: 1, once: true,
    intro: [n('도윤이가 붕어빵 봉투를 만지작거리며 돌아가지 않는다.'), c('사장님은… 왜 붕어빵 가게 하세요?'), c('저는 하고 싶은 게 있는데, 다들 공부나 하래요.', 'sad')],
    choices: [
      { id: 'doyun_s1_a', text: '하고 싶은 게 있다는 건 멋진 거야. 뭔데?', affinityDelta: 6, setsFlag: 'doyun_s1_dream',
        reply: [c('…요리요. 사람들이 맛있게 먹는 거 보는 게 좋아서요.'), p('그럼 한번 제대로 알아봐. 응원할게.'), c('네. 고마워요.', 'happy')] },
      { id: 'doyun_s1_b', text: '지금 공부도 나중에 분명 도움이 돼.', affinityDelta: 3, setsFlag: 'doyun_s1_study',
        reply: [c('그렇겠죠…?'), c('일단 해 볼게요. 대신 시험 끝나면 여기 올래요.', 'happy')] },
    ],
  },
  {
    id: 'doyun_s2_dream', customerId: 'doyun', minAffinity: 35, minStage: 1, requiresFlag: 'doyun_s1_dream', once: true,
    intro: [c('사장님, 부탁이 있어요.'), c('반죽 붓는 거 한 번만 옆에서 봐도 돼요? 진짜 배우고 싶어요.', 'surprised')],
    choices: [
      { id: 'doyun_s2_dream_a', text: '좋아. 대신 손 깨끗이 씻고 와.', affinityDelta: 7, setsFlag: 'doyun_apprentice',
        reply: [n('도윤이는 숨도 안 쉬고 반죽이 퍼지는 걸 지켜봤다.'), c('와… 중앙부터 천천히 퍼지네요.', 'surprised'), c('꼭 저만의 가게 차릴 거예요.', 'happy')] },
      { id: 'doyun_s2_dream_b', text: '부모님과 먼저 이야기해 보는 건 어때?', affinityDelta: 4,
        reply: [c('…맞아요. 숨기지 말고 말해 볼게요.')] },
    ],
  },
  {
    id: 'doyun_s2_study', customerId: 'doyun', minAffinity: 35, minStage: 1, requiresFlag: 'doyun_s1_study', once: true,
    intro: [c('사장님! 성적 올랐어요!', 'happy'), c('약속대로 시험 끝나서 왔어요. 친구들도 데려왔고요.')],
    choices: [
      { id: 'doyun_s2_study_a', text: '축하해! 오늘은 축하 기념 하나 더.', affinityDelta: 6, setsFlag: 'doyun_celebrate',
        reply: [c('역시 사장님! 이제 요리 얘기도 해 보려고요.', 'happy')] },
      { id: 'doyun_s2_study_b', text: '열심히 했구나. 이제 하고 싶은 것도 같이 생각해 봐.', affinityDelta: 5,
        reply: [c('네. 사실 아직 요리가 좋아요. 천천히 고민해 볼게요.')] },
    ],
  },

  // 서아 — 정체 비공개
  {
    id: 'seoa_s1', customerId: 'seoa', minAffinity: 10, minStage: 2, once: true,
    intro: [n('서아가 붕어빵을 들고 이리저리 빛에 비춰 본다.'), c('사장님, 이 붕어빵… 사진 한 장만 찍어도 될까요?'), c('너무 예쁘게 구워져서요.', 'happy')],
    choices: [
      { id: 'seoa_s1_a', text: '그럼요. 제일 잘 나온 걸로 골라 드릴게요.', affinityDelta: 6, setsFlag: 'seoa_s1_photo',
        reply: [c('와, 고마워요! 이 테두리 좀 봐요.', 'happy'), n('서아는 한참 동안 각도를 고르며 즐거워했다.')] },
      { id: 'seoa_s1_b', text: '사진 찍는 거 좋아하시나 봐요?', affinityDelta: 4, setsFlag: 'seoa_s1_secret',
        reply: [c('음… 좋아하는 걸 오래 기억하고 싶어서요.'), c('자세한 건 비밀이에요.', 'happy')] },
    ],
  },
  {
    id: 'seoa_s2_photo', customerId: 'seoa', minAffinity: 35, minStage: 2, requiresFlag: 'seoa_s1_photo', once: true,
    intro: [c('사장님, 요즘 손님 많아지셨죠?'), c('…좋은 가게는 원래 다들 알아보는 법이에요.', 'happy'), n('서아는 의미심장하게 웃었다.')],
    choices: [
      { id: 'seoa_s2_photo_a', text: '서아 씨가 자주 와 준 덕분인 것 같아요.', affinityDelta: 6, setsFlag: 'seoa_trust',
        reply: [c('에이, 저는 그냥 맛있게 먹었을 뿐인걸요.', 'happy'), c('앞으로도 계속 올게요.')] },
      { id: 'seoa_s2_photo_b', text: '혹시 서아 씨가 뭔가 하신 거예요?', affinityDelta: 3,
        reply: [c('글쎄요~ 그건 비밀.', 'happy'), c('사장님은 지금처럼 맛있게만 구워 주세요.')] },
    ],
  },
  {
    id: 'seoa_s2_secret', customerId: 'seoa', minAffinity: 35, minStage: 2, requiresFlag: 'seoa_s1_secret', once: true,
    intro: [c('사장님은 제가 뭐 하는 사람인지 안 궁금하세요?')],
    choices: [
      { id: 'seoa_s2_secret_a', text: '말하고 싶을 때 말해 줘요. 지금은 단골손님이면 충분해요.', affinityDelta: 7, setsFlag: 'seoa_trust',
        reply: [c('…그 말 듣고 싶었나 봐요.', 'happy'), c('여긴 제가 편하게 쉴 수 있는 곳이에요.')] },
      { id: 'seoa_s2_secret_b', text: '조금 궁금하긴 해요.', affinityDelta: 2,
        reply: [c('후후, 언젠가요. 오늘은 슈크림 하나 더!', 'happy')] },
    ],
  },

  // 유진
  {
    id: 'yujin_s1', customerId: 'yujin', minAffinity: 10, minStage: 2, once: true,
    intro: [n('유진이가 붕어빵을 받아 들고 한참 바라본다.'), c('어릴 때 엄마가 퇴근길에 꼭 이거 사 오셨거든요.'), c('자취하고 나서는 집에 잘 못 가요.', 'sad')],
    choices: [
      { id: 'yujin_s1_a', text: '이번 주말에 하나 사 들고 가 보는 건 어때요?', affinityDelta: 6, setsFlag: 'yujin_s1_home',
        reply: [c('…그럴까요? 엄마 좋아하시겠다.', 'happy')] },
      { id: 'yujin_s1_b', text: '여기 올 때마다 집 생각나면 좋겠네요.', affinityDelta: 4, setsFlag: 'yujin_s1_regular',
        reply: [c('벌써 그래요. 여기 오면 마음이 따뜻해져요.', 'happy')] },
    ],
  },
  {
    id: 'yujin_s2_home', customerId: 'yujin', minAffinity: 35, minStage: 2, requiresFlag: 'yujin_s1_home', once: true,
    intro: [c('사장님, 엄마가 이거 전해 드리래요.'), n('유진이가 작은 귤 봉지를 내민다.'), c('붕어빵 맛있었다고, 우리 딸 잘 챙겨 줘서 고맙다고요.', 'happy')],
    choices: [
      { id: 'yujin_s2_home_a', text: '감사히 먹을게요. 어머님께 꼭 인사 전해 주세요.', affinityDelta: 6, setsFlag: 'yujin_family',
        reply: [c('네! 다음엔 엄마랑 같이 올게요.', 'happy')] },
      { id: 'yujin_s2_home_b', text: '오히려 제가 더 고맙죠.', affinityDelta: 4,
        reply: [c('헤헤, 사장님도 꼭 쉬엄쉬엄 하세요.')] },
    ],
  },
  {
    id: 'yujin_s2_regular', customerId: 'yujin', minAffinity: 35, minStage: 2, requiresFlag: 'yujin_s1_regular', once: true,
    intro: [c('사장님, 저 졸업 작품 주제 정했어요.'), c('동네 가게들 이야기를 그리기로 했어요. 여기도 넣어도 돼요?', 'surprised')],
    choices: [
      { id: 'yujin_s2_regular_a', text: '영광이에요. 예쁘게 그려 줘요.', affinityDelta: 6, setsFlag: 'yujin_artwork',
        reply: [c('완성되면 제일 먼저 보여 드릴게요!', 'happy')] },
      { id: 'yujin_s2_regular_b', text: '붕어빵 굽는 모습도 넣어 줄래요?', affinityDelta: 5,
        reply: [c('당연하죠! 반죽 붓는 장면이 제일 좋아요.', 'happy')] },
    ],
  },

  // 단골 회사원 (이름 미정)
  {
    id: 'rother_s1', customerId: 'regular_other', minAffinity: 10, minStage: 3, once: true,
    intro: [n('늦은 시간, 넥타이를 느슨하게 푼 단골 회사원이 카운터에 기댄다.'), c('요즘 회사에서 계속 실수만 해요.', 'sad'), c('쉬고 싶은데 쉬면 안 될 것 같아서요.')],
    choices: [
      { id: 'rother_s1_a', text: '쉬어야 실수도 줄어요. 하루쯤 쉬어 보세요.', affinityDelta: 6, setsFlag: 'rother_s1_rest',
        reply: [c('…그래도 될까요?'), c('이번 달엔 꼭 연차 써 볼게요.', 'happy')] },
      { id: 'rother_s1_b', text: '오늘은 따뜻한 붕어빵 먹고 푹 자요.', affinityDelta: 4, setsFlag: 'rother_s1_snack',
        reply: [c('네. 이 맛에 버티는 것 같아요.', 'happy')] },
    ],
  },
  {
    id: 'rother_s2_rest', customerId: 'regular_other', minAffinity: 35, minStage: 3, requiresFlag: 'rother_s1_rest', once: true,
    intro: [c('사장님, 저 사실 오래 고민한 게 있어요.'), c('작은 카페를 해 보고 싶어요. 사장님 보면서 용기가 났어요.', 'surprised')],
    choices: [
      { id: 'rother_s2_rest_a', text: '처음엔 저도 노점에서 시작했어요. 할 수 있어요.', affinityDelta: 7, setsFlag: 'rother_dream',
        reply: [c('그 말 진짜 힘이 되네요.', 'happy'), c('가게 열면 붕어빵 납품 부탁드려도 돼요?')] },
      { id: 'rother_s2_rest_b', text: '천천히 준비해도 늦지 않아요.', affinityDelta: 4,
        reply: [c('네. 회사 다니면서 차근차근 준비해 볼게요.')] },
    ],
  },
  {
    id: 'rother_s2_snack', customerId: 'regular_other', minAffinity: 35, minStage: 3, requiresFlag: 'rother_s1_snack', once: true,
    intro: [c('사장님, 저 이번에 팀장 됐어요!', 'happy'), c('팀원들한테 첫 간식은 여기 붕어빵으로 하고 싶어서요.')],
    choices: [
      { id: 'rother_s2_snack_a', text: '축하드려요! 제일 잘 구운 걸로 담아 드릴게요.', affinityDelta: 6, setsFlag: 'rother_leader',
        reply: [c('역시 믿고 오길 잘했어요.', 'happy')] },
      { id: 'rother_s2_snack_b', text: '이제 더 바빠지시겠네요. 끼니 꼭 챙기세요.', affinityDelta: 5,
        reply: [c('네. 그래도 여기는 꼭 들를게요.')] },
    ],
  },
];

/** 서아 대사에 절대 나오면 안 되는 정체 노출 단어 (테스트에서 검사) */
export const SEOA_FORBIDDEN_WORDS = [
  'SNS', 'sns', '크리에이터', '인플루언서', '유튜버', '유튜브', '인스타', '틱톡', '릴스',
  '팔로워', '구독자', '구독', '채널', '영상', '업로드', '방송', '계정', '피드', '좋아요 수',
];
