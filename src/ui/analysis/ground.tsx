// 圓盤的底：左右半邊、外圈、感應區、鍵的號碼
import { memo } from 'react';
import { type Point, positionXY } from '../../core/geometry.ts';
import { toTenth } from '../parts/axis.ts';
import css from './ground.module.css';

export const VIEW = '-134 -134 268 268';
/** 外圈的按鍵離中心多遠 */
const RADIUS = 100;
const KEYS = [1, 2, 3, 4, 5, 6, 7, 8];
const SENSORS = ['C', ...['A', 'B', 'D', 'E'].flatMap((ring) => KEYS.map((key) => ring + key))];

export const Ground = memo(function Ground() {
  return (
    <>
      <path className={css.ground} data-hand="L" d={`M0 ${-RADIUS}A100 100 0 0 0 0 ${RADIUS}Z`} />
      <path className={css.ground} data-hand="R" d={`M0 ${-RADIUS}A100 100 0 0 1 0 ${RADIUS}Z`} />
      <circle className={css.rim} r={RADIUS} />
      {SENSORS.map((position) => {
        const [x, y] = toXY(positionXY(position));
        return <circle key={position} className={css.sensor} cx={x} cy={y} r={1.6} />;
      })}
      {KEYS.map((key) => {
        const [x, y] = toXY(positionXY(String(key)), 1.22);
        return (
          <text key={key} className={css.key} x={x} y={y + 5}>
            {key}
          </text>
        );
      })}
    </>
  );
});

/** 換成畫面的座標：y 往下是正 */
export function toXY([x, y]: Point, reach = 1): [number, number] {
  return [toTenth(x * RADIUS * reach), toTenth(-y * RADIUS * reach)];
}
