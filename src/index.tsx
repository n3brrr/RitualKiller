import React from 'react'
import ReactDOM from 'react-dom/client'
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'
import App from './App'
import { I18nProvider } from './i18n/I18nProvider'
import { ToastProvider } from './components/ui/ToastProvider'
import { captureUnexpected, initObservability } from './lib/observability'
import '@fontsource/cinzel/600.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => captureUnexpected(error, 'query'),
  }),
  mutationCache: new MutationCache({
    onError: (error) => captureUnexpected(error, 'mutation'),
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

initObservability()

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('No se puede encontrar el elemento #root')

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>
  </React.StrictMode>,
)
