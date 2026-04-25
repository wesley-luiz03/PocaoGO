import React, { useEffect, useState } from 'react'
import {
  Alert,
  SafeAreaView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { supabase } from '../lib/supabase'

export default function DriverHomeScreen() {
  const [isOnline, setIsOnline] = useState(false)
  const [isApproved, setIsApproved] = useState(false)
  const [driverName, setDriverName] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadDriverData()
  }, [])

  async function loadDriverData() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Busca perfil + status do motorista em paralelo
      const [profileRes, driverRes] = await Promise.all([
        supabase.from('profiles').select('full_name').eq('id', user.id).single(),
        supabase.from('drivers').select('active, approved').eq('id', user.id).single(),
      ])

      if (profileRes.data) {
        setDriverName(profileRes.data.full_name)
      }

      if (driverRes.error) {
        Alert.alert('Erro', driverRes.error.message)
        return
      }

      const { active, approved } = driverRes.data
      setIsApproved(!!approved)
      setIsOnline(!!active)

      if (!approved) {
        Alert.alert(
          'Cadastro em análise',
          'Seu perfil de motorista ainda não foi aprovado. Aguarde a liberação.'
        )
      }
    } finally {
      setLoading(false)
    }
  }

  async function toggleOnlineStatus(value: boolean) {
    // Usa o estado local — não precisa buscar no banco de novo
    if (!isApproved) {
      Alert.alert('Aguardando aprovação', 'Você ainda não pode ficar online.')
      return
    }

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const { error } = await supabase
        .from('drivers')
        .update({ active: value })
        .eq('id', user.id)

      if (error) {
        Alert.alert('Erro', error.message)
        return
      }

      setIsOnline(value)
    } catch {
      Alert.alert('Erro', 'Não foi possível atualizar seu status.')
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut()
  }

  return (
    <SafeAreaView style={{ flex: 1, padding: 24 }}>
      <Text style={{ fontSize: 28, fontWeight: '700', marginBottom: 4 }}>
        Área do Motorista
      </Text>

      {driverName ? (
        <Text style={{ fontSize: 16, color: '#666', marginBottom: 24 }}>
          Olá, {driverName.split(' ')[0]}! 👋
        </Text>
      ) : (
        <Text style={{ fontSize: 16, color: '#666', marginBottom: 24 }}>
          Gerencie sua disponibilidade para receber corridas
        </Text>
      )}

      {/* Status online/offline */}
      <View
        style={{
          borderWidth: 1,
          borderColor: isOnline ? '#22c55e' : '#ddd',
          borderRadius: 12,
          padding: 16,
          marginBottom: 16,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: isOnline ? '#f0fdf4' : '#fafafa',
        }}
      >
        <View>
          <Text style={{ fontSize: 16, fontWeight: '700' }}>
            {isOnline ? '🟢 Online' : '⚫ Offline'}
          </Text>
          <Text style={{ fontSize: 13, color: '#888', marginTop: 2 }}>
            {isOnline
              ? 'Você está recebendo corridas'
              : 'Ative para receber corridas'}
          </Text>
        </View>

        <Switch
          value={isOnline}
          onValueChange={toggleOnlineStatus}
          disabled={loading || !isApproved}
          trackColor={{ true: '#22c55e', false: '#ccc' }}
        />
      </View>

      {/* Aviso de não aprovado */}
      {!isApproved && !loading && (
        <View
          style={{
            backgroundColor: '#fef9c3',
            borderRadius: 10,
            padding: 14,
            marginBottom: 16,
          }}
        >
          <Text style={{ color: '#854d0e', fontSize: 14 }}>
            ⏳ Seu cadastro está em análise. Assim que for aprovado, você poderá
            começar a receber corridas.
          </Text>
        </View>
      )}

      <TouchableOpacity
        onPress={handleLogout}
        style={{
          borderWidth: 1,
          borderColor: '#ccc',
          padding: 16,
          borderRadius: 12,
          marginTop: 'auto',
        }}
      >
        <Text style={{ textAlign: 'center', fontWeight: '600' }}>Sair</Text>
      </TouchableOpacity>
    </SafeAreaView>
  )
}
