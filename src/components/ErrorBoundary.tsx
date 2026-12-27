import { Component, type ReactNode } from 'react'

/**
 * 화면 하나가 열리지 않아도 하얀 화면으로 멈추지 않게: 까닭과 다시 여는 버튼을 보여 줌.
 * (공부 답안은 풀 때마다 저장되므로 새로 고쳐도 잃지 않음)
 */
export default class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(e: unknown) {
    console.error('화면 오류', e)
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false })
  }
  render() {
    if (!this.state.failed) return this.props.children
    const offline = typeof navigator !== 'undefined' && !navigator.onLine
    return (
      <div role="alert" className="mx-auto max-w-md px-5 py-12">
        <h1 className="text-xl font-bold">화면을 열지 못했어요</h1>
        <p className="mt-2 text-base leading-relaxed text-zinc-600 dark:text-zinc-300">{offline ? '인터넷 연결이 끊겨 있어요. 연결한 뒤 다시 열어 주세요.' : '다시 열면 대부분 해결돼요.'} 지금까지 푼 답안은 저장되어 있어요.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="min-h-[48px] rounded-xl bg-emerald-700 px-5 text-base font-bold text-white" onClick={() => window.location.reload()}>
            다시 열기
          </button>
          <a href={import.meta.env.BASE_URL} className="inline-flex min-h-[48px] items-center rounded-xl border border-zinc-300 px-5 text-base font-semibold dark:border-zinc-600">
            홈으로
          </a>
        </div>
      </div>
    )
  }
}
