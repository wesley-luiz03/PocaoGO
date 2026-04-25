import React, { useState } from 'react'
import {
  Alert,
  SafeAreaView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { supabase } from '../lib/supabase'
import { RootStackParamList } from '../navigation/RootNavigator'

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>

export default function LoginScreen({ navigation }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin() {
    if (!email.trim() || !password) {
      Alert.alert('Atenção', 'Preencha e-mail e senha.')
      return
    }

    try {
      setLoading(true)

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) {
        Alert.alert('Erro ao entrar', error.message)
      }
      // Navegação é controlada pelo RootNavigator via onAuthStateChange
    } catch {
      Alert.alert('Erro', 'Não foi possível fazer login.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Text style={{ fontSize: 30, fontWeight: '700', marginBottom: 8 }}>
        Entrar
      </Text>
      <Text style={{ fontSize: 16, color: '#666', marginBottom: 24 }}>
        Acesse sua conta no app de mobilidade
      </Text>

      <TextInput
        placeholder="E-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        style={inputStyle}
      />

      <TextInput
        placeholder="Senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        style={inputStyle}
      />

      <TouchableOpacity
        onPress={handleLogin}
        disabled={loading}
        style={{
          backgroundColor: '#111',
          padding: 16,
          borderRadius: 10,
          alignItems: 'center',
          marginBottom: 12,
          opacity: loading ? 0.7 : 1,
        }}
      >
        <Text style={{ color: '#fff', fontWeight: '700' }}>
          {loading ? 'Entrando...' : 'Entrar'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => navigation.navigate('Register')}>
        <Text style={{ textAlign: 'center', color: '#333' }}>
          Não tem conta? Criar cadastro
        </Text>
      </TouchableOpacity>

      {/* Botão de debug — remova em produção */}
      <View style={{ marginTop: 32 }}>
        <TouchableOpacity
          onPress={async () => {
            await supabase.auth.signOut()
            Alert.alert('Sessão limpa')
          }}
          style={{
            borderWidth: 1,
            borderColor: '#ccc',
            padding: 12,
            borderRadius: 10,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: '#999', fontSize: 13 }}>
            [DEBUG] Limpar sessão
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

const inputStyle = {
  borderWidth: 1 as const,
  borderColor: '#ccc',
  borderRadius: 10,
  padding: 14,
  marginBottom: 12,
}
