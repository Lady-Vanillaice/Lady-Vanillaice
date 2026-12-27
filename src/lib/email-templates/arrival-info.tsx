import React from 'react'
import { Section, Text } from '@react-email/components'
import { t, type EmailLang } from './lang'

/** Kasten „So findest du zu mir“. Den Text liefert arrival.server.ts nur bei festem Termin. */
export const ArrivalInfo = ({ arrival, lang }: { arrival?: { de: string[]; en: string[] }; lang?: EmailLang }) =>
  arrival ? (
    <Section style={box}>
      <Text style={title}>{t(lang, '🚗 So findest du zu mir', '🚗 How to find me')}</Text>
      {t(lang, arrival.de, arrival.en).map((line, i) => (
        <Text key={i} style={text}>{line}</Text>
      ))}
    </Section>
  ) : null

const box = { backgroundColor: '#faf7f2', border: '1px solid #ead9bf', padding: '18px 20px', borderRadius: 2, margin: '16px 0' }
const title = { fontSize: 15, fontWeight: 700 as const, color: '#7a5c33', margin: '0 0 8px' }
const text = { fontSize: 14, lineHeight: '22px', margin: '0 0 6px', color: '#2a2018' }
