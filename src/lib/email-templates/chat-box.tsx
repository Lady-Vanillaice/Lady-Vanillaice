import React from 'react'
import { Button, Section, Text } from '@react-email/components'

/** Kasten, der den Gast in den persönlichen Chat statt zur E-Mail führt. */
export const ChatBox = ({ url, lang }: { url?: string; lang?: 'de' | 'en' }) => {
  if (!url) return null
  const en = lang === 'en'
  return (
    <Section style={box}>
      <Text style={title}>{en ? 'Write to me in the chat' : 'Schreib mir im Chat'}</Text>
      <Text style={text}>
        {en
          ? 'It is best to write to me directly in the chat. Everything is clearly in one place there, nothing gets lost, and I can reply to you more easily than by e-mail.'
          : 'Schreib mir am besten direkt hier im Chat. Da ist alles übersichtlich an einem Ort, nichts geht unter, und ich kann dir leichter antworten als per E-Mail.'}
      </Text>
      <Button href={url} style={btn}>{en ? 'Open chat' : 'Chat öffnen'}</Button>
      <Text style={small}>
        {en
          ? 'The chat is private, only I read it. The link is just for you, so please do not share it. As soon as I reply, you will get an e-mail.'
          : 'Der Chat ist privat, nur ich lese mit. Der Link ist nur für dich, gib ihn bitte nicht weiter. Sobald ich dir antworte, bekommst du eine E-Mail.'}
      </Text>
    </Section>
  )
}

const box = { backgroundColor: '#faf7f2', border: '2px solid #b8945f', padding: '18px 20px', borderRadius: 2, margin: '20px 0', textAlign: 'center' as const }
const title = { fontSize: 18, fontWeight: 700 as const, color: '#7a5c33', margin: '0 0 8px' }
const text = { fontSize: 15, lineHeight: '24px', margin: '0 0 14px', color: '#2a2018' }
const btn = { backgroundColor: '#b8945f', color: '#ffffff', padding: '12px 22px', fontSize: 14, letterSpacing: 1, textDecoration: 'none', borderRadius: 2, display: 'inline-block' }
const small = { fontSize: 12, lineHeight: '18px', margin: '14px 0 0', color: '#7a6a55' }
