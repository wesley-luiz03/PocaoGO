import React, { useEffect, useState } from 'react'
import {
  Alert,
  SafeAreaView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { supabase } from '../lib/supabase'

export default function PassengerHomeScreen() {
  const [passengerName, setPassengerName] = useState('')

  useEffect(() => {
    loadPassengerName()
  }, [])

  async function loadPassengerName() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .single()

    if (data?.full_name) {
      setPassengerName(data.full_name.split(' ')[0])
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut()
  }

  function handleRequestRide() {
    Alert.alert(
      'Em breve! 🏍️',
      'A tela de solicitar corrida será implementada na próxima etapa.'
    )
  }

  return (
    <SafeAreaView style={{ flex: 1, padding: 24 }}>
      <Text style={{ fontSize: 28, fontWeight: '700', marginBottom: 4 }}>
        Olá{passengerName ? `, ${passengerName}` : ''}! 👋
      </Text>

      <Text style={{ fontSize: 16, color: '#666', marginBottom: 32 }}>
        Para onde você vai hoje?
      </Text>

      {/* Card de solicitar corrida */}
      <View
        style={{
          backgroundColor: '#f5f5f5',
          borderRadius: 16,
          padding: 20,
          marginBottom: 16,
        }}
      >
        <Text style={{ fontSize: 15, color: '#444', marginBottom: 16 }}>
          🏍️ Moto-táxi disponível em Poção
        </Text>

        <TouchableOpacity
          onPress={handleRequestRide}
          style={{
            backgroundColor: '#111',
            padding: 16,
            borderRadius: 12,
          }}
        >
          <Text
            style={{ color: '#fff', textAlign: 'center', fontWeight: '700', fontSize: 16 }}
          >
            Solicitar corrida
          </Text>
        </TouchableOpacity>
      </View>

      {/* Histórico — placeholder */}
      <View
        style={{
          borderWidth: 1,
          borderColor: '#eee',
          borderRadius: 12,
          padding: 16,
          marginBottom: 16,
        }}
      >
        <Text style={{ fontWeight: '600', marginBottom: 4 }}>
          Suas corridas
        </Text>
        <Text style={{ color: '#999', fontSize: 14 }}>
          Nenhuma corrida realizada ainda.
        </Text>
      </View>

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
