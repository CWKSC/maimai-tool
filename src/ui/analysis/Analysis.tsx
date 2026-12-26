import { type KeyboardEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { actionsOf } from '../../core/hands/actions.ts';
import { timeAt } from '../../core/tempo.ts';
import type { AnalysisResult, Hand, HandHint } from '../../core/types.ts';
import { groupSongs, type Sheet } from '../book.ts';
import { arrange, chooseHand, type Fixed, NOT_FIXED, releaseHand } from '../hands.ts';
import { useNarrow, useStable } from '../hooks.ts';
import { momentOf } from '../notes/lanes.ts';
import { NoSheets } from '../parts/NoSheets.tsx';
import { clock, describeBar, wholeBeat } from '../words.ts';
import css from './Analysis.module.css';
import { Disc } from './Disc.tsx';
import { Heading } from './Heading.tsx';
import { Dimensions, Motifs, Patterns, Sections } from './Lists.tsx';
import { NoteInfo } from './NoteInfo.tsx';
import { Overview } from './Overview.tsx';
import { sectionAt } from './player/clock.ts';
import { Controls } from './player/Controls.tsx';
import { leadOf, type Options, USUAL } from './player/options.ts';
import { Stage } from './player/Stage.tsx';
import { usePlayer } from './player/usePlayer.ts';
import { eventsOf, isSamePick, type Picked, placesOf } from './picked.ts';
import { Unrolled } from './Unrolled.tsx';
import { HEAD, usePane } from './usePane.ts';

/** 展開圖一秒多高（px） */
const SCALE = { usual: 156, least: 70, most: 420 };
/** 展開圖每捲這麼多（px）才換一次要畫的範圍，上下各多畫 SPARE */
const PAGE = 600;
const SPARE = 300;
/** 選到的音離框的邊緣不到這麼多（px），就算看不到 */
const EDGE = 15;

interface Props {
  sheet?: Sheet;
  sheets: Sheet[];
  /** 從第幾秒看起 */
  at?: number;
  /** 變了就是重新打開 */
  visit: number;
  onSwitch: (sheet: string) => void;
  onFix: (sheet: string, fixed: Fixed) => void;
  onText: (source: number) => void;
  onPaste: () => void;
}

export function Analysis({ sheet, sheets, visit, onPaste, ...rest }: Props) {
  const [scale, setScale] = useState(SCALE.usual);
  const [options, setOptions] = useState(USUAL);
  if (!sheet) return <NoSheets onPaste={onPaste} />;
  const song = groupSongs(sheets).find((all) => all.includes(sheet))!;
  return (
    <Reader
      key={visit}
      sheet={sheet}
      song={song}
      scale={scale}
      onScale={setScale}
      options={options}
      onOptions={setOptions}
      {...rest}
    />
  );
}

/** 使用者在一張譜上標的東西 */
interface Marked {
  chart: AnalysisResult;
  /** 選到第幾個音 */
  selected?: number;
  picked?: Picked;
  /** 剛剛改手之前，每個音用哪隻手 */
  before?: HandHint[];
}

type Panel = 'chart' | 'sections' | 'patterns' | 'motifs';

interface ReaderProps extends Pick<Props, 'at' | 'onSwitch' | 'onFix' | 'onText'> {
  sheet: Sheet;
  /** 同一首歌的每個難度 */
  song: Sheet[];
  scale: number;
  onScale: (scale: number) => void;
  options: Options;
  onOptions: (options: Options) => void;
}

function Reader(props: ReaderProps) {
  const { sheet, song, at, scale, onScale, options, onOptions, onSwitch, onFix, onText } = props;
  const { chart, fixed } = sheet;
  const { events, sections, tempo, patterns, motifs } = chart;
  const end = sections.at(-1)!.end;
  const isNarrow = useNarrow();
  const [panel, setPanel] = useState<Panel>('chart');
  const [marked, setMarked] = useState<Marked>({ chart });
  // 換了難度，或是改了譜面文字，標的就不算了
  const { selected, picked, before }: Marked = marked.chart === chart ? marked : { chart };
  // 開頭通常很空，所以從第 2 段看起
  const pane = usePane(at ?? sections[1]?.start ?? 0, scale);
  /** 手機上從下面出現的面板 */
  const drawer = useRef<HTMLDivElement>(null);
  /** 展開圖上標出播到哪裡的線 */
  const line = useRef<HTMLDivElement>(null);
  /** 播放剛停在第幾秒 */
  const stopped = useRef<number>(undefined);
  const player = usePlayer({
    chart,
    options,
    onTime: (time) => {
      pane.moveTo(time);
      if (line.current) line.current.style.transform = `translateY(${time * scale}px)`;
    },
    onStop: (time) => {
      stopped.current = time;
    },
  });
  const { isPlaying } = player;

  const hands = useMemo(() => arrange(chart, fixed), [chart, fixed]);
  const actions = useMemo(() => actionsOf(events, hands), [events, hands]);
  const places = useMemo(() => (picked ? placesOf(chart, picked) : []), [chart, picked]);
  const lit = useMemo(() => picked && eventsOf(chart, picked), [chart, picked]);
  const groups = useMemo(() => {
    const byRule = Map.groupBy(patterns, ({ rule }) => rule);
    return [...byRule].sort(([, a], [, b]) => b.length - a.length);
  }, [patterns]);
  const order = useMemo(() => {
    return [...events.keys()].sort((a, b) => momentOf(events[a]) - momentOf(events[b]));
  }, [events]);

  /** 改手要改哪個音：順便按到的觸碰，改的是它跟著的星星 */
  const target = selected === undefined ? -1 : (hands[selected].ride ?? selected);
  const given = fixed.get(target);
  /** 跟著換手的音 */
  const moved = useMemo(() => {
    const changed = given && before ? hands.filter(({ event, hand }) => hand !== before[event].hand) : [];
    return new Set(changed.map(({ event }) => event).filter((event) => event !== selected));
  }, [hands, before, given, selected]);

  /** 圓盤畫這一刻，也看它在第幾段 */
  const focus = player.time ?? (selected === undefined ? pane.now : momentOf(events[selected]));
  const beat = wholeBeat(tempo, focus);
  const current = sectionAt(sections, focus);

  const isVisible = (event: number, { top, height }: { top: number; height: number }) => {
    const y = momentOf(events[event]) * scale;
    return y > top + EDGE && y < top + height - EDGE;
  };
  // 停下來時手機上的圓盤會收起來，展開圖變高，要捲回停的那一刻
  useLayoutEffect(() => {
    if (!isPlaying && stopped.current !== undefined) pane.moveTo(stopped.current);
    stopped.current = undefined;
  }, [isPlaying]);
  // 選到看不到的音，就捲過去
  useLayoutEffect(() => {
    if (selected !== undefined && pane.height && !isVisible(selected, pane)) pane.moveTo(focus);
  }, [selected, pane.height]);
  // 手機上整頁可能比螢幕高（難度很多、曲名很長），面板出現或變高時要捲進來
  useLayoutEffect(() => {
    if (selected !== undefined || isPlaying) drawer.current?.scrollIntoView({ block: 'nearest' });
  }, [selected, given, moved.size, isPlaying]);
  // 捲到看不到選到的音，就不選了
  const scroll = useStable(() => {
    if (isPlaying) {
      if (!pane.isMoved()) return;
      takeOver();
    }
    const view = pane.read();
    if (view && selected !== undefined && !isVisible(selected, view)) select();
  });

  /** 使用者自己捲了，就停在捲到的地方 */
  const takeOver = useStable(() => {
    player.stop();
    stopped.current = undefined;
  });
  const select = useStable((event?: number) => {
    player.stop();
    setMarked({ chart, picked, selected: event });
  });
  const jump = useStable((time: number, next: Picked | undefined = picked) => {
    setMarked({ chart, picked: next });
    if (isNarrow) setPanel('chart');
    if (isPlaying) player.play(time);
    else pane.moveTo(time);
  });
  const toggle = useStable(() => {
    if (isPlaying) return player.stop();
    setMarked({ chart, picked });
    if (isNarrow) setPanel('chart');
    // 已經在結尾就從頭播
    player.play(focus < end - 0.05 ? focus : 0);
  });
  /** 沒說哪個時間，就跳到接下來的那一處；再點一次就不標了 */
  const pick = useStable((next: Picked, time?: number) => {
    if (time !== undefined) return jump(time, next);
    if (isSamePick(picked, next)) return setMarked({ chart, selected });
    const all = placesOf(chart, next);
    jump((all.find(({ start }) => start >= focus) ?? all[0]).start, next);
  });
  const choose = (hand: Hand) => {
    if (selected === undefined || hands[selected].hand === hand) return;
    setMarked({ chart, picked, selected, before: hands });
    onFix(sheet.id, chooseHand(chart, fixed, target, hand));
  };
  /** 換到前一個或後一個音 */
  const step = (by: 1 | -1) => {
    const passed = order.filter((event) => momentOf(events[event]) < pane.now).length;
    const place = selected === undefined ? passed - (by > 0 ? 1 : 0) : order.indexOf(selected);
    select(order[Math.max(0, Math.min(order.length - 1, place + by))]);
  };
  const press = useStable((event: KeyboardEvent) => {
    // 按著 Alt、⌘ 的是瀏覽器的上一頁、下一頁
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    // 焦點在按鈕上的話，空白鍵是按那個按鈕
    if (event.key === ' ' && event.target instanceof HTMLButtonElement) return;
    if (event.key === 'ArrowDown') step(1);
    else if (event.key === 'ArrowUp') step(-1);
    else if (event.key === 'ArrowLeft') choose('L');
    else if (event.key === 'ArrowRight') choose('R');
    else if (event.key === ' ') toggle();
    else if (event.key === 'Escape') setMarked({ chart });
    else return;
    event.preventDefault();
  });
  const zoom = useStable((factor: number) => {
    const next = Math.max(SCALE.least, Math.min(SCALE.most, scale * factor));
    pane.keep(focus, next);
    onScale(next);
  });
  const change = useStable((id: string) => onSwitch(id));
  const showText = useStable(() => onText(sheet.source));

  const disc = player.time !== undefined ? (
    <Stage events={events} hands={hands} time={player.time} lead={leadOf(options)} />
  ) : (
    <Disc
      events={events}
      hands={hands}
      actions={actions}
      from={timeAt(tempo, beat)}
      to={timeAt(tempo, beat + 1)}
      selected={selected}
    />
  );
  const note = selected !== undefined && (
    <NoteInfo
      chart={chart}
      event={selected}
      hint={hands[selected]}
      given={given}
      moved={moved.size}
      onChoose={choose}
      onRelease={() => onFix(sheet.id, releaseHand(fixed, target))}
    />
  );
  // 只改了選到的這個音的話，上面已經有還原。播放時地方要留給圓盤
  const restore = !isPlaying && fixed.size > (given ? 1 : 0) && (
    <p className={css.restore}>
      你改了 {fixed.size} 個音
      <button type="button" className="outlined" onClick={() => onFix(sheet.id, NOT_FIXED)}>
        全部還原
      </button>
    </p>
  );

  const show = (name: Panel) => {
    if (isNarrow && name !== 'chart') player.stop();
    setPanel(name);
  };
  const shown = !isNarrow && panel === 'chart' ? 'sections' : panel;
  const tabs = (
    <div className={css.tabs} role="group" aria-label="看什麼">
      {[
        ...(isNarrow ? [{ name: 'chart' as const, text: '展開圖' }] : []),
        { name: 'sections' as const, text: `段落 ${sections.length}` },
        { name: 'patterns' as const, text: `配置 ${groups.length}` },
        { name: 'motifs' as const, text: `重複 ${motifs.length}` },
      ].map(({ name, text }) => (
        <button key={name} type="button" aria-pressed={name === shown} onClick={() => show(name)}>
          {text}
        </button>
      ))}
    </div>
  );

  return (
    <main className={css.page}>
      <Heading sheet={sheet} song={song} onSwitch={change} onText={showText} />
      <Overview
        chart={chart}
        current={current}
        from={Math.max(0, pane.top / scale)}
        to={Math.min(end, (pane.top + pane.height) / scale)}
        places={places}
        isNarrow={isNarrow}
        onJump={jump}
      />
      <Controls isPlaying={isPlaying} options={options} onToggle={toggle} onOptions={onOptions} />
      <div className={css.body}>
        {isNarrow ? (
          tabs
        ) : (
          <div className={css.side} onKeyDown={press}>
            <p className={css.now}>
              <b>{clock(focus)}</b>
              {describeBar(tempo, focus)}
            </p>
            <div className={css.disc} data-playing={isPlaying}>
              {disc}
            </div>
            {!isPlaying && (
              <div className={css.note}>
                {note || <p>點右邊展開圖上的音，看建議哪隻手、有多確定，也可以改。</p>}
              </div>
            )}
            {restore}
          </div>
        )}
        {(!isNarrow || shown === 'chart') && (
          <div className={css.chart}>
            <Unrolled
              chart={chart}
              hands={hands}
              actions={actions}
              scale={scale}
              width={pane.width}
              first={Math.max(-HEAD, Math.floor((pane.top - SPARE) / PAGE) * PAGE)}
              last={Math.ceil((pane.top + pane.height + SPARE) / PAGE) * PAGE}
              beat={beat}
              lit={lit}
              rule={picked && 'rule' in picked ? picked.rule : undefined}
              fixed={fixed}
              moved={moved}
              selected={selected}
              isNarrow={isNarrow}
              isPlaying={isPlaying}
              paneRef={pane.ref}
              lineRef={line}
              onScroll={scroll}
              onDrag={takeOver}
              onKeyDown={press}
              onSelect={select}
              onZoom={zoom}
            />
            {isNarrow && (isPlaying || note || restore) && (
              <div ref={drawer} className={css.drawer} onKeyDown={press}>
                {isPlaying ? <div className={css.stage}>{disc}</div> : note && disc}
                {note}
                {restore}
              </div>
            )}
          </div>
        )}
        {shown !== 'chart' && (
          <div className={css.lists}>
            {!isNarrow && tabs}
            <div className={css.list}>
              {shown === 'sections' && (
                <>
                  {isNarrow && <Dimensions chart={chart} />}
                  <Sections chart={chart} hands={hands} current={current} onJump={jump} />
                </>
              )}
              {shown === 'patterns' && (
                <Patterns groups={groups} end={end} picked={picked} onPick={pick} />
              )}
              {shown === 'motifs' && <Motifs chart={chart} picked={picked} onPick={pick} />}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
