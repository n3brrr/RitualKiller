// Public i18n API. The provider component lives in ./I18nProvider so this
// module only exports hooks, types and helpers (keeps React Fast Refresh happy).
export { useI18n } from './context'
export {
  achievementKey,
  difficultyKeys,
  frequencyKeys,
  rarityKeys,
  shopItemKey,
  translateRank,
  type TranslationKey,
  type TranslationParams,
} from './keys'
