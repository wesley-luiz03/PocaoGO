import React, { useState } from 'react'
import {
  Alert,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Switch,
} from 'react-native'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { supabase } from '../lib/supabase'
import { RootStackParamList } from '../navigation/RootNavigator'

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>
type Role = 'passenger' | 'driver'
type Gender = 'masculino' | 'feminino' | 'nao_informar'

// ─── Helpers de formatação ────────────────────────────────────────────────────

function onlyDigits(value: string) {
  return value.replace(/\D/g, '')
}

function formatPhone(value: string) {
  const d = onlyDigits(value).slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7, 11)}`
}

function formatCpf(value: string) {
  const d = onlyDigits(value).slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`
}

function formatDate(value: string) {
  const d = onlyDigits(value).slice(0, 8)
  if (d.length <= 2) return d
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4, 8)}`
}

function parseDate(date: string): Date | null {
  const [day, month, year] = date.split('/')
  if (!day || !month || !year || year.length !== 4) return null
  const parsed = new Date(Number(year), Number(month) - 1, Number(day))
  return isNaN(parsed.getTime()) ? null : parsed
}

function isAdult(date: Date) {
  const today = new Date()
  let age = today.getFullYear() - date.getFullYear()
  const m = today.getMonth() - date.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < date.getDate())) age--
  return age >= 18
}

function isValidPassword(pw: string) {
  return /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>_\-\\/]).{8,}$/.test(pw)
}

// ─── Componente ───────────────────────────────────────────────────────────────

export default function RegisterScreen({ navigation }: Props) {
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [cpf, setCpf] = useState('')
  const [gender, setGender] = useState<Gender>('nao_informar')
  const [birthDate, setBirthDate] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('passenger')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleRegister() {
    // ── Validações ──
    if (!fullName.trim()) {
      Alert.alert('Campo obrigatório', 'Informe seu nome completo.')
      return
    }

    const phoneDigits = onlyDigits(phone)
    if (phoneDigits.length < 10 || phoneDigits.length > 11) {
      Alert.alert('Telefone inválido', 'Informe um telefone com DDD e número válido.')
      return
    }

    const cpfDigits = onlyDigits(cpf)
    if (cpfDigits.length !== 11) {
      Alert.alert('CPF inválido', 'O CPF deve conter 11 dígitos.')
      return
    }

    const parsedBirthDate = parseDate(birthDate)
    if (!parsedBirthDate) {
      Alert.alert('Data inválida', 'Informe a data no formato DD/MM/AAAA.')
      return
    }
    if (!isAdult(parsedBirthDate)) {
      Alert.alert('Cadastro não permitido', 'É necessário ter pelo menos 18 anos.')
      return
    }

    if (!email.trim()) {
      Alert.alert('Campo obrigatório', 'Informe seu e-mail.')
      return
    }

    if (!isValidPassword(password)) {
      Alert.alert(
        'Senha inválida',
        'A senha deve ter no mínimo 8 caracteres, 1 letra maiúscula, 1 número e 1 caractere especial.'
      )
      return
    }

    if (password !== confirmPassword) {
      Alert.alert('Senhas diferentes', 'A confirmação da senha não confere.')
      return
    }

    if (!acceptedTerms) {
      Alert.alert('Termos obrigatórios', 'Você precisa aceitar os termos de privacidade.')
      return
    }

    try {
      setLoading(true)

      // ── 1. Criar usuário no Auth ──
      // IMPORTANTE: signUp pode logar automaticamente (se confirmação de email
      // estiver desabilitada no Supabase). Por isso inserimos o perfil ANTES
      // de qualquer navegação automática acontecer.
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          // Passamos os dados extras para o user_metadata como fallback,
          // mas o perfil real vai na tabela profiles abaixo.
          data: { role },
        },
      })

      if (signUpError) {
        Alert.alert('Erro no cadastro', signUpError.message)
        return
      }

      const userId = data.user?.id
      if (!userId) {
        Alert.alert('Erro', 'Usuário não foi criado corretamente.')
        return
      }

      // ── 2. Inserir perfil ──
      const { error: profileError } = await supabase.from('profiles').insert({
        id: userId,
        full_name: fullName.trim(),
        phone: `+55 ${phone}`,
        cpf: formatCpf(cpf),
        gender,
        birth_date: parsedBirthDate.toISOString().split('T')[0],
        role,                     // ← coluna 'role' na tabela profiles
        accepted_terms: acceptedTerms,
      })

      if (profileError) {
        Alert.alert('Erro ao salvar perfil', profileError.message)
        // Tenta limpar o usuário criado no Auth para evitar inconsistência
        await supabase.auth.signOut()
        return
      }

      // ── 3. Se for motorista, inserir na tabela drivers ──
      if (role === 'driver') {
        const { error: driverError } = await supabase.from('drivers').insert({
          id: userId,
          approved: false,
          active: false,
        })

        if (driverError) {
          Alert.alert('Aviso', 'Conta criada, mas houve um erro ao configurar perfil de motorista. Entre em contato com o suporte.')
        }
      }

      // ── 4. Deslogar antes de ir para o Login ──
      // Isso evita que o onAuthStateChange redirecione automaticamente
      // para a tela do usuário enquanto ainda estamos na tela de cadastro.
      await supabase.auth.signOut()

      Alert.alert(
        'Conta criada! ✓',
        'Seu cadastro foi concluído. Faça login para continuar.',
        [{ text: 'OK', onPress: () => navigation.navigate('Login') }]
      )
    } catch (error: any) {
      Alert.alert('Erro', error?.message || 'Não foi possível concluir o cadastro.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 40 }}>
        <Text style={{ fontSize: 30, fontWeight: '700', marginBottom: 8 }}>
          Criar conta
        </Text>
        <Text style={{ fontSize: 16, color: '#666', marginBottom: 24 }}>
          Preencha os dados para se cadastrar
        </Text>

        <TextInput
          placeholder="Nome completo*"
          value={fullName}
          onChangeText={setFullName}
          style={inputStyle}
        />

        <TextInput
          placeholder="Telefone* (ex: 87912345678)"
          value={phone}
          onChangeText={(t) => setPhone(formatPhone(t))}
          keyboardType="phone-pad"
          style={inputStyle}
        />

        <TextInput
          placeholder="CPF*"
          value={cpf}
          onChangeText={(t) => setCpf(formatCpf(t))}
          keyboardType="number-pad"
          style={inputStyle}
        />

        <Text style={labelStyle}>Gênero</Text>
        <View style={optionGroupStyle}>
          {(
            [
              { label: 'Masculino', value: 'masculino' },
              { label: 'Feminino', value: 'feminino' },
              { label: 'Prefiro não informar', value: 'nao_informar' },
            ] as { label: string; value: Gender }[]
          ).map((item) => (
            <TouchableOpacity
              key={item.value}
              onPress={() => setGender(item.value)}
              style={[
                optionButtonStyle,
                gender === item.value && selectedOptionButtonStyle,
              ]}
            >
              <Text
                style={[
                  optionButtonTextStyle,
                  gender === item.value && selectedOptionButtonTextStyle,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TextInput
          placeholder="Data de nascimento* (DD/MM/AAAA)"
          value={birthDate}
          onChangeText={(t) => setBirthDate(formatDate(t))}
          keyboardType="number-pad"
          style={inputStyle}
        />

        <TextInput
          placeholder="E-mail*"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          style={inputStyle}
        />

        <Text style={labelStyle}>Tipo de conta*</Text>
        <View style={optionGroupStyle}>
          {(
            [
              { label: '🧍 Passageiro', value: 'passenger' },
              { label: '🏍️ Motorista', value: 'driver' },
            ] as { label: string; value: Role }[]
          ).map((item) => (
            <TouchableOpacity
              key={item.value}
              onPress={() => setRole(item.value)}
              style={[
                optionButtonStyle,
                role === item.value && selectedOptionButtonStyle,
              ]}
            >
              <Text
                style={[
                  optionButtonTextStyle,
                  role === item.value && selectedOptionButtonTextStyle,
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TextInput
          placeholder="Senha* (mín. 8 chars, 1 maiúscula, 1 número, 1 especial)"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          style={inputStyle}
        />

        <TextInput
          placeholder="Confirmar senha*"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          style={inputStyle}
        />

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 24,
            borderWidth: 1,
            borderColor: '#ddd',
            borderRadius: 12,
            padding: 14,
          }}
        >
          <Text style={{ flex: 1, marginRight: 12 }}>
            Li e aceito os termos de privacidade*
          </Text>
          <Switch value={acceptedTerms} onValueChange={setAcceptedTerms} />
        </View>

        <TouchableOpacity
          onPress={handleRegister}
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
            {loading ? 'Criando conta...' : 'Cadastrar'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={{ textAlign: 'center', color: '#333' }}>
            Já tenho conta
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  )
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const inputStyle = {
  borderWidth: 1 as const,
  borderColor: '#ccc',
  borderRadius: 10,
  padding: 14,
  marginBottom: 12,
}

const labelStyle = {
  fontSize: 15,
  fontWeight: '600' as const,
  marginBottom: 8,
  marginTop: 4,
}

const optionGroupStyle = {
  flexDirection: 'row' as const,
  gap: 8,
  marginBottom: 12,
  flexWrap: 'wrap' as const,
}

const optionButtonStyle = {
  borderWidth: 1 as const,
  borderColor: '#ccc',
  borderRadius: 10,
  paddingVertical: 10,
  paddingHorizontal: 14,
}

const selectedOptionButtonStyle = {
  backgroundColor: '#111',
  borderColor: '#111',
}

const optionButtonTextStyle = {
  color: '#111',
  fontWeight: '600' as const,
}

const selectedOptionButtonTextStyle = {
  color: '#fff',
}
