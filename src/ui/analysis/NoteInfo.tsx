import type { AnalysisResult, Hand, HandHint } from '../../core/types.ts';
import { certainty } from '../hands.ts';
import { momentOf } from '../notes/lanes.ts';
import { describeBar, HAND_NAMES, nameNote } from '../words.ts';
import css from './NoteInfo.module.css';

const HANDS: Hand[] = ['L', 'R'];

interface Props {
  chart: AnalysisResult;
  event: number;
  hint: HandHint;
  /** 使用者指定的手 */
  given?: Hand;
  /** 剛剛有幾個音跟著換手 */
  moved: number;
  onChoose: (hand: Hand) => void;
  onRelease: () => void;
}

/** 選到的音：在哪裡、建議哪隻手、換手 */
export function NoteInfo({ chart, event, hint, given, moved, onChoose, onRelease }: Props) {
  const note = chart.events[event];
  const warning = describeWarning(hint);
  return (
    <>
      <div className={css.info}>
        <div className={css.name}>
          <h2>{nameNote(note)}</h2>
          <span>{describeBar(chart.tempo, momentOf(note))}</span>
        </div>
        <div className={css.hands} role="group" aria-label="用哪隻手">
          {HANDS.map((hand) => (
            <button
              key={hand}
              type="button"
              data-hand={hand}
              aria-pressed={hint.hand === hand}
              onClick={() => onChoose(hand)}
            >
              {HAND_NAMES[hand]}
            </button>
          ))}
        </div>
        <p>{describeHint(hint, chart.hands[event], given)}</p>
        {warning && <p className={css.warning}>{warning}</p>}
      </div>
      {given && (
        <div className={css.change}>
          <span>{moved ? `旁邊 ${moved} 個音跟著換手（虛線框）` : '其他音不用換手'}</span>
          <button type="button" className="outlined" onClick={onRelease}>
            還原
          </button>
        </div>
      )}
    </>
  );
}

/** 只說建議，不說正確，因為沒有請會打的人確認過 */
function describeHint(hint: HandHint, advised: HandHint, given?: Hand): string {
  const name = HAND_NAMES[hint.hand];
  // 旁邊的音改過之後，也可能是把這個音指定回建議的手
  if (given === advised.hand) return `你指定${name}，和建議一樣`;
  if (given) return `建議是${HAND_NAMES[advised.hand]}，你改成${name}`;
  if (hint.impossible) return `先排給${name}`;
  return [`兩手都可以，稍微偏${name}`, `稍微偏向${name}`, `很確定是${name}`][certainty(hint)];
}

function describeWarning({ ride, impossible, crossing }: HandHint): string {
  if (ride !== undefined) return '滑星星時會順便按到';
  if (impossible) return '這裡排不出可行的打法';
  return crossing ? '這裡兩手會交叉' : '';
}
