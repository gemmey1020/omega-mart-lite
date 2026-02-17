import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { loadConfig } from './loader'
import type { StoreConfig } from './schema'

const ConfigContext = createContext<StoreConfig | null>(null)

interface ConfigProviderProps {
  children: ReactNode
}

export function ConfigProvider({ children }: ConfigProviderProps) {
  const [config, setConfig] = useState<StoreConfig | null>(null)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    let isMounted = true

    void loadConfig()
      .then((loadedConfig) => {
        if (isMounted) {
          setConfig(loadedConfig)
        }
      })
      .catch((caughtError: unknown) => {
        if (isMounted) {
          setError(caughtError)
        }
      })

    return () => {
      isMounted = false
    }
  }, [])

  if (error) {
    throw error
  }

  if (config === null) {
    return null
  }

  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>
}

export function useConfig(): StoreConfig {
  const config = useContext(ConfigContext)
  if (config === null) {
    throw new Error('CONFIG_CONTEXT_UNAVAILABLE')
  }
  return config
}
