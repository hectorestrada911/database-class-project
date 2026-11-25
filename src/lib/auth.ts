import { useSyncExternalStore } from 'react'
import type { Session } from '@supabase/supabase-js'
import { resetWorkspace, supabase } from './api'

let session: Session | null = null
let ready = false
let snapshot: { session: Session | null; ready: boolean } = { session, ready }
const listeners = new Set<() => void>()

function emit() {
  snapshot = { session, ready }
  listeners.forEach((l) => l())
}

supabase.auth.getSession().then(({ data }) => {
  session = data.session
  ready = true
  emit()
})

supabase.auth.onAuthStateChange((_event, next) => {
  session = next
  ready = true
  resetWorkspace()
  emit()
})

export function useSession(): { session: Session | null; ready: boolean } {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => snapshot,
    () => snapshot,
  )
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw new Error(error.message)
}

export async function signUp(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password })
  if (error) throw new Error(error.message)
  if (!data.session) throw new Error('Check your email to finish creating the account.')
}

export async function signOut() {
  resetWorkspace()
  const { error } = await supabase.auth.signOut()
  if (error) throw new Error(error.message)
}

export async function changePassword(password: string) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw new Error(error.message)
}
