import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, requireSupabase, supabase } from '../services/supabase'

const AuthContext = createContext(null)
const message = (error) => error?.message || 'Не удалось выполнить действие. Попробуйте ещё раз.'

async function signedAvatar(path) {
  if (!path) return ''
  const { data, error } = await requireSupabase().storage.from('avatars').createSignedUrl(path, 60 * 60 * 24 * 180)
  return error ? '' : data?.signedUrl || ''
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [recoveryMode, setRecoveryMode] = useState(false)

  const loadProfile = async (currentUser) => {
    if (!currentUser) { setProfile(null); return }
    const client = requireSupabase()
    let { data, error } = await client.from('profiles').select('*').eq('user_id', currentUser.id).maybeSingle()
    if (error) throw new Error(message(error))
    if (!data) {
      const payload = { user_id: currentUser.id, display_name: currentUser.user_metadata?.display_name || currentUser.email?.split('@')[0] || 'Пользователь' }
      const created = await client.from('profiles').upsert(payload, { onConflict: 'user_id' }).select().single()
      if (created.error) throw new Error(message(created.error))
      data = created.data
    }
    setProfile({ ...data, avatarUrl: await signedAvatar(data.avatar_path) })
  }

  useEffect(() => {
    if (!supabase) { setLoading(false); return undefined }
    let mounted = true
    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!mounted) return
      if (error) console.warn(error.message)
      setSession(data.session || null); setUser(data.session?.user || null)
      if (data.session?.user) { try { await loadProfile(data.session.user) } catch (profileError) { console.warn(profileError.message) } }
      if (mounted) setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession || null); setUser(nextSession?.user || null)
      if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true)
      if (nextSession?.user) loadProfile(nextSession.user).catch((error) => console.warn(error.message))
      else setProfile(null)
    })
    return () => { mounted = false; listener.subscription.unsubscribe() }
  }, [])

  const api = useMemo(() => ({
    configured: isSupabaseConfigured, loading, session, user, profile, recoveryMode,
    async signIn(email, password) {
      const { error } = await requireSupabase().auth.signInWithPassword({ email, password })
      if (error) throw new Error(message(error))
    },
    async signUp(email, password, displayName) {
      const { data, error } = await requireSupabase().auth.signUp({ email, password, options: { data: { display_name: displayName }, emailRedirectTo: window.location.origin } })
      if (error) throw new Error(message(error))
      return { needsEmailConfirmation: !data.session }
    },
    async sendReset(email) {
      const { error } = await requireSupabase().auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
      if (error) throw new Error(message(error))
    },
    async signOut() {
      const { error } = await requireSupabase().auth.signOut()
      if (error) throw new Error(message(error))
    },
    async updateProfile({ displayName, avatarFile }) {
      if (!user) throw new Error('Сначала войдите в аккаунт.')
      const client = requireSupabase(); let avatarPath = profile?.avatar_path || null
      if (avatarFile) {
        if (!avatarFile.type.startsWith('image/')) throw new Error('Можно выбрать только изображение.')
        if (avatarFile.size > 2 * 1024 * 1024) throw new Error('Размер аватара не должен превышать 2 МБ.')
        const extension = avatarFile.name.split('.').pop() || 'jpg'
        avatarPath = `${user.id}/avatar.${extension}`
        const upload = await client.storage.from('avatars').upload(avatarPath, avatarFile, { upsert: true, contentType: avatarFile.type })
        if (upload.error) throw new Error(message(upload.error))
      }
      const auth = await client.auth.updateUser({ data: { display_name: displayName } })
      if (auth.error) throw new Error(message(auth.error))
      const saved = await client.from('profiles').upsert({ user_id: user.id, display_name: displayName, avatar_path: avatarPath }, { onConflict: 'user_id' }).select().single()
      if (saved.error) throw new Error(message(saved.error))
      setProfile({ ...saved.data, avatarUrl: await signedAvatar(saved.data.avatar_path) })
    },
    async changePassword(password) {
      if (password.length < 8) throw new Error('Пароль должен содержать не менее 8 символов.')
      const { error } = await requireSupabase().auth.updateUser({ password })
      if (error) throw new Error(message(error))
      setRecoveryMode(false)
    },
    dismissRecovery() { setRecoveryMode(false) },
  }), [loading, session, user, profile, recoveryMode])
  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth должен использоваться внутри AuthProvider')
  return value
}
