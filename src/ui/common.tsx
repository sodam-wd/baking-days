import type { ReactNode } from 'react';
import type { IngredientId, RecipeId } from '../contracts/types';
import { CONFIG, RECIPES, SHOP_ITEMS } from '../data';

/** 가게 이름 표시 (D108). 빈 값이면 설정의 기본 이름(임시값) */
export function displayShopName(name: string | undefined | null): string {
  const n = (name ?? '').trim();
  return n || CONFIG.defaultShopName || '우리 붕어빵';
}

export function won(n: number): string {
  return `${Math.round(n).toLocaleString('ko-KR')}원`;
}

export function grams(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 2)}kg`;
  return `${Math.round(n)}g`;
}

export function recipeOf(id: RecipeId) {
  return RECIPES.find((r) => r.id === id);
}

export function recipeName(id: RecipeId): string {
  return recipeOf(id)?.name ?? id;
}

export function ingredientLabel(id: IngredientId | 'bag'): string {
  if (id === 'batter') return SHOP_ITEMS.find((i) => i.id === 'batter')?.label ?? '반죽';
  if (id === 'bag') return SHOP_ITEMS.find((i) => i.id === 'bag')?.label ?? '봉투';
  return recipeName(id);
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function ConfirmDialog(props: {
  title: string;
  children?: ReactNode;
  confirmText: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={props.title}>
      <div className="modal">
        <h2>{props.title}</h2>
        <div className="modal-body">{props.children}</div>
        <div className="modal-actions">
          <button className="btn" onClick={props.onCancel}>{props.cancelText ?? '취소'}</button>
          <button className={`btn ${props.danger ? 'btn-danger' : 'btn-primary'}`} onClick={props.onConfirm}>
            {props.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

/** 작은 아이콘 SVG (보드의 기본 UI 아이콘 톤) */
export function Icon({ name, size = 22 }: { name: 'coin' | 'clock' | 'heart' | 'star' | 'calendar' | 'book' | 'fish' | 'lock'; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true } as const;
  switch (name) {
    case 'coin':
      return (
        <svg {...common}><circle cx="12" cy="12" r="10" fill="#E9B567" stroke="#a87a2e" strokeWidth="2" /><circle cx="12" cy="12" r="5.5" fill="none" stroke="#a87a2e" strokeWidth="1.6" /></svg>
      );
    case 'clock':
      return (
        <svg {...common}><circle cx="12" cy="12" r="10" fill="#FFF3DF" stroke="#795047" strokeWidth="2" /><path d="M12 6v6l4 2" stroke="#795047" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
      );
    case 'heart':
      return <svg {...common}><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" fill="#e06a5c" stroke="#9c3f35" strokeWidth="1.6" /></svg>;
    case 'star':
      return <svg {...common}><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.5l1.3-6.6L2.5 9.3l6.6-.8z" fill="#E9B567" stroke="#a87a2e" strokeWidth="1.5" /></svg>;
    case 'calendar':
      return <svg {...common}><rect x="3" y="5" width="18" height="16" rx="3" fill="#FFF3DF" stroke="#795047" strokeWidth="2" /><path d="M3 10h18M8 3v4M16 3v4" stroke="#795047" strokeWidth="2" /></svg>;
    case 'book':
      return <svg {...common}><path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z" fill="#FFF3DF" stroke="#795047" strokeWidth="1.8" /><path d="M12 6v14" stroke="#795047" strokeWidth="1.8" /></svg>;
    case 'lock':
      return <svg {...common}><rect x="5" y="10" width="14" height="11" rx="2" fill="#c9b6a8" stroke="#795047" strokeWidth="1.8" /><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#795047" strokeWidth="1.8" fill="none" /></svg>;
    case 'fish':
    default:
      return (
        <svg {...common} viewBox="0 0 120 80"><path d="M8 40 C8 22 26 8 52 8 C74 8 88 18 96 28 L114 12 C118 22 118 30 110 40 C118 50 118 58 114 68 L96 52 C88 62 74 72 52 72 C26 72 8 58 8 40 Z" fill="#E9B567" stroke="#795047" strokeWidth="6" /></svg>
      );
  }
}
