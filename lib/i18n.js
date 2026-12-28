export const t = (key, ...values) => chrome.i18n.getMessage(key, values.map(String));

const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

export const classificationLabel = (classification) => t(`label${capitalize(classification)}`);
export const classificationVerdict = (classification, move) => t(`verdict${capitalize(classification)}`, move);
export const presetLabel = (preset) => t(`preset${capitalize(preset)}`);
export const timeClassLabel = (timeClass) => t(`timeClass${capitalize(timeClass)}`) || timeClass;

export function localizeDocument() {
  for (const element of document.querySelectorAll("[data-i18n]")) element.textContent = t(element.dataset.i18n);
  for (const element of document.querySelectorAll("[data-i18n-label]")) element.setAttribute("aria-label", t(element.dataset.i18nLabel));
  for (const element of document.querySelectorAll("[data-i18n-placeholder]")) element.placeholder = t(element.dataset.i18nPlaceholder);
}
