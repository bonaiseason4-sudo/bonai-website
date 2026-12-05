import type { AccountabilityEntry, AccountabilityExcuse, AccountabilityItem } from '../../types/accountability'

export function DailyItem({ item, tile, checked, entry, excuse, disabled, onToggle, onExcuse, onWithdraw }: {
  item: AccountabilityItem; tile: boolean; checked: boolean; entry?: AccountabilityEntry; excuse?: AccountabilityExcuse; disabled: boolean;
  onToggle: () => void; onExcuse: () => void; onWithdraw: () => void;
}) {
  const pending = excuse?.status === 'PENDING', approved = excuse?.status === 'APPROVED', recovered = entry?.mode === 'RECOVERY'
  const blocked = disabled || pending || approved || recovered
  const state = recovered ? 'تم الاستدراك' : pending ? 'العذر قيد المراجعة' : approved ? 'عذر مقبول' : excuse?.status === 'REJECTED' ? 'العذر مرفوض' : ''
  const content = <>{item.guidance && <p>{item.guidance}</p>}{item.content.map(c => <div key={c.id}><h3>{c.kind === 'DHIKR' ? 'الذكر' : c.kind === 'VIRTUE' ? 'فضيلة العمل' : 'إرشاد'}</h3><p className="ac-content-text">{c.body}</p>{c.source && <small>{c.source}</small>}</div>)}</>
  return <div className={`ac-item${tile ? ' ac-item--tile' : ''}`}>
    {!tile && <div className="ac-item-copy"><strong>{item.label}</strong>{state && <small>{state}</small>}</div>}
    <div className="ac-item-actions"><button className="ac-mark" type="button" aria-pressed={checked} aria-label={`${item.label}: ${state || (checked ? 'محدد، إلغاء العلامة' : 'تسجيل الأداء في يومه')}`} disabled={blocked} onClick={onToggle}>{tile && <span aria-hidden="true">{checked ? '✓' : '○'}</span>}{tile ? item.label : approved ? 'عذر مقبول' : recovered ? 'استدراك' : checked ? '✓ تم' : item.action_label}</button>
      {!checked && !recovered && !approved && item.excuse_allowed && item.kind !== 'obligatory_prayer' && excuse?.status !== 'REJECTED' && <button className="ac-text-button" type="button" disabled={disabled} onClick={pending ? onWithdraw : onExcuse} aria-label={`${pending ? 'سحب عذر' : 'تقديم عذر عن'} ${item.label}`}>{pending ? 'سحب العذر' : 'تقديم عذر'}</button>}
    </div>
    {item.content.length > 0 && <details className="ac-content-help"><summary aria-label={`الذكر والفضيلة والإرشاد: ${item.label}`}>الذكر والفضيلة</summary>{content}</details>}
    {tile && state && <small>{state}</small>}
  </div>
}
