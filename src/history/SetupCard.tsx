import { useState } from 'react'
import { Copy } from 'lucide-react'
import KH_SQL from '../../supabase/12_korean_history.sql?raw'
import { useCopy } from './useCopy'
import { Panel, PanelHead } from './ui'

/** 한국사 표가 아직 없을 때 */
export function SetupCard() {
  const { copied, copy } = useCopy()
  const [show, setShow] = useState(false)
  return (
    <Panel className="mx-auto max-w-xl">
      <PanelHead title="한국사 학습 표를 한 번 만들어야 해요" />
      <p className="st-sub text-[15px] leading-relaxed">
        아래 SQL을 Supabase의 SQL Editor에서 실행하거나, Supabase에 연결된 ChatGPT에 실행을 부탁하세요. 새 표만 만들고 지텔프·운동·AI 기록은 바꾸지 않아요. 실행한 뒤 새로고침하면 바로 시작할 수 있어요.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button className="st-btn-main" onClick={async () => (await copy('sql', KH_SQL)) || setShow(true)}>
          <Copy size={18} /> {copied === 'sql' ? '복사했어요' : 'SQL 복사'}
        </button>
        <button className="st-link" onClick={() => setShow((v) => !v)}>
          {show ? 'SQL 닫기' : 'SQL 보기'}
        </button>
      </div>
      {show && <pre className="mt-2 max-h-72 overflow-auto whitespace-pre rounded-xl p-3 text-[12px]" style={{ background: 'var(--st-soft)' }}>{KH_SQL}</pre>}
    </Panel>
  )
}
