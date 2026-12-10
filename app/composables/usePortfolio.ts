import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

export interface PortfolioCase {
  id: string
  client: string
  title: string
  desc: string
  image: string
  discipline: string
  kpiFrom?: string
  kpiTo: string
  kpiLabel: string
  tags: string[]
}

/**
 * Single source for the real portfolio content, shared by every design variant.
 * Copy stays in i18n; this only shapes it.
 */
export function usePortfolio() {
  const { t, locale } = useI18n()
  const isPt = computed(() => locale.value === 'pt')

  const cases = computed<PortfolioCase[]>(() => [
    {
      id: 'pelando',
      client: 'Pelando',
      title: t('work.pelando.title'),
      desc: t('work.pelando.desc'),
      image: isPt.value ? '/images/pelando_mockup_pt.jpg' : '/images/pelando_mockup_en.jpg',
      discipline: t('tags.research'),
      kpiFrom: '1.3★',
      kpiTo: '4.7★',
      kpiLabel: isPt.value ? 'nota na App Store' : 'App Store rating',
      tags: [t('tags.research'), t('tags.strategy'), t('tags.analytics')]
    },
    {
      id: 'institutions',
      client: 'Harvard · NYU',
      title: t('work.institutions.title'),
      desc: t('work.institutions.desc'),
      image: '/images/institutions_mockup.jpg',
      discipline: t('work.institutions.tag'),
      kpiTo: 'Web',
      kpiLabel: isPt.value ? 'sites de alto desempenho' : 'high-performance websites',
      tags: [t('tags.engineering'), t('tags.performance'), t('tags.cms')]
    },
    {
      id: 'stf',
      client: 'STF',
      title: t('work.stf.title'),
      desc: t('work.stf.desc'),
      image: isPt.value ? '/images/stf_mockup_pt.jpg' : '/images/stf_mockup_en.jpg',
      discipline: t('work.stf.tag'),
      kpiTo: 'A11y',
      kpiLabel: t('work.stf.kpi'),
      tags: [t('tags.ux'), t('tags.accessibility'), t('tags.designSystem')]
    },
    {
      id: 'bb',
      client: 'Banco do Brasil',
      title: t('work.bb.title'),
      desc: t('work.bb.desc'),
      image: '/images/bb_mockup.jpg',
      discipline: t('tags.researchOps'),
      kpiTo: '60M+',
      kpiLabel: isPt.value ? 'usuários' : 'users',
      tags: [t('tags.researchOps'), t('tags.strategy'), t('tags.workshops')]
    }
  ])

  const stats = computed(() => [
    { value: '15+', label: t('services.stats.years'), sub: t('services.stats.buildingDesc') },
    { value: '7+', label: t('services.stats.years'), sub: t('services.stats.leadingDesc') },
    { value: t('services.stats.millions'), label: t('services.stats.ofUsers'), sub: t('services.stats.impactedDesc') },
    { value: 'LATAM · NA', label: t('services.stats.experience'), sub: t('services.stats.culturesDesc') }
  ])

  const playbooks = computed(() => [1, 2, 3].map(n => ({
    title: t(`playbooks.item${n}.title`),
    desc: t(`playbooks.item${n}.desc`)
  })))

  const story = computed(() => [1, 2, 3].map(n => ({
    title: t(`about.step${n}.title`),
    desc: t(`about.step${n}.desc`)
  })))

  const clients = [
    { name: 'Harvard', file: 'harvard' },
    { name: 'Facebook', file: 'facebook' },
    { name: 'UNICEF', file: 'unicef' },
    { name: 'NYU', file: 'nyu' },
    { name: 'Banco do Brasil', file: 'bb' },
    { name: 'STF', file: 'stf' }
  ]

  const email = 'hello@amano.solutions'
  const links = [
    { label: 'LinkedIn', href: 'https://linkedin.com/in/seidgy' },
    { label: 'GitHub', href: 'https://github.com/seidgy' }
  ]

  return { cases, stats, playbooks, story, clients, email, links, isPt, locale }
}
