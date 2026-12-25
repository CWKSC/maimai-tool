import css from './Bar.module.css';

interface Props {
  name: string;
  /** 0–100 */
  value: number;
  /** 一組一起比的時候：這條是不是最高的 */
  isTop?: boolean;
}

/** 一條橫的長條和它的數字 */
export function Bar({ name, value, isTop }: Props) {
  return (
    <div className={css.bar} data-top={isTop}>
      <span>{name}</span>
      <span className={css.rail} aria-hidden="true">
        <span style={{ width: `${value}%` }} />
      </span>
      <span className={css.value}>{value}</span>
    </div>
  );
}
