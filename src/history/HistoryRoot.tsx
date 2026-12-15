import { Outlet } from 'react-router-dom'
import { HistoryProvider } from './useHistory'

export default function HistoryRoot() {
  return (
    <HistoryProvider>
      <Outlet />
    </HistoryProvider>
  )
}
