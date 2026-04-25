import React, { useEffect, useRef, useState } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import LoginScreen from '../screens/LoginScreen'
import RegisterScreen from '../screens/RegisterScreen'
import PassengerHomeScreen from '../screens/PassengerHomeScreen'
import DriverHomeScreen from '../screens/DriverHomeScreen'

export type RootStackParamList = {
  Login: undefined
  Register: undefined
  PassengerHome: undefined
  DriverHome: undefined
}

const Stack = createNativeStackNavigator<RootStackParamList>()

type AppState =
  | { status: 'loading' }
  | { status: 'unauthenticated' }
  | { status: 'authenticated'; role: 'passenger' | 'driver' }
  | { status: 'error' }

export default function RootNavigator() {
  const [appState, setAppState] = useState<AppState>({ status: 'loading' })
  // Evita race condition: se uma busca de role anterior ainda estiver
  // rodando quando uma nova sessão chegar, ignoramos o resultado antigo.
  const fetchingRef = useRef<string | null>(null)

  useEffect(() => {
    // 1. Carrega sessão existente (ex: app reaberto)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        loadRole(session.user.id)
      } else {
        setAppState({ status: 'unauthenticated' })
      }
    })

    // 2. Escuta mudanças de auth (login, logout, cadastro)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user) {
          loadRole(session.user.id)
        } else {
          fetchingRef.current = null
          setAppState({ status: 'unauthenticated' })
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  async function loadRole(userId: string) {
    // Marca qual userId estamos buscando agora
    fetchingRef.current = userId
    setAppState({ status: 'loading' })

    // Pequeno delay para garantir que o INSERT do perfil
    // (feito no RegisterScreen logo após o signUp) já foi concluído
    await new Promise((resolve) => setTimeout(resolve, 500))

    // Se o userId mudou enquanto esperávamos, aborta
    if (fetchingRef.current !== userId) return

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', userId)
        .single()

      // Checa de novo após o await
      if (fetchingRef.current !== userId) return

      if (error || !data?.role) {
        console.warn('Role não encontrado:', error?.message)
        setAppState({ status: 'unauthenticated' })
        return
      }

      const role = data.role as 'passenger' | 'driver'
      setAppState({ status: 'authenticated', role })
    } catch (e: any) {
      console.error('Erro ao carregar role:', e?.message)
      setAppState({ status: 'error' })
    }
  }

  if (appState.status === 'loading') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#111" />
      </View>
    )
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {appState.status !== 'authenticated' ? (
        // Stack de autenticação
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
        </>
      ) : appState.role === 'driver' ? (
        <Stack.Screen name="DriverHome" component={DriverHomeScreen} />
      ) : (
        <Stack.Screen name="PassengerHome" component={PassengerHomeScreen} />
      )}
    </Stack.Navigator>
  )
}
