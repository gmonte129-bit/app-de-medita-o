import { reflectionSchema } from './refugio';

export const meditationAngles = [
  'acolher a emoção sem negar a dificuldade',
  'destacar uma verdade específica da passagem escolhida',
  'propor um passo concreto para as próximas horas',
  'mostrar uma esperança que convive com a dor',
  'tratar descanso, limites e cuidado com o corpo',
  'falar de confiança sem exigir que a pessoa se sinta forte',
] as const;

export type MeditationHistoryEntry = {
  id: string;
  mood: string;
  feeling: string;
  content: unknown;
};

export function chooseMeditationAngle(seed: string) {
  let hash = 0;
  for (const character of seed) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return meditationAngles[hash % meditationAngles.length] ?? meditationAngles[0];
}

export function buildMeditationBrief(
  displayName: string | null | undefined,
  history: MeditationHistoryEntry[],
) {
  return {
    nome: displayName?.trim() || null,
    abordagem_desta_meditacao: chooseMeditationAngle(history[0]?.id ?? 'primeira-meditacao'),
    historico_recente: history.slice(0, 5).map((entry) => {
      const parsed = reflectionSchema.safeParse(entry.content);
      return {
        sentimento: entry.mood,
        relato: entry.feeling,
        acolhimento: parsed.success ? parsed.data.welcome : '',
        reflexao: parsed.success ? parsed.data.reflection : '',
        pratica: parsed.success ? parsed.data.practice : '',
        oracao: parsed.success ? parsed.data.prayer : '',
      };
    }),
  };
}
