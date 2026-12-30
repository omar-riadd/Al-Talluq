// Interface texts. Every pair is [Arabic, English].
export const text = {
  nav: {
    home: ["الرئيسية", "Home"],
    about: ["من نحن", "About"],
    services: ["خدماتنا", "Services"],
    projects: ["المشاريع", "Projects"],
    clients: ["العملاء والتصنيفات", "Clients"],
    gallery: ["من الموقع", "On site"],
    contact: ["اتصل بنا", "Contact"],
  },
  menu: ["القائمة", "Menu"],
  close: ["إغلاق", "Close"],
  skip: ["انتقل إلى المحتوى", "Skip to content"],
  otherLanguage: ["English", "العربية"],
  otherLanguageLabel: ["View this page in English", "عرض هذه الصفحة بالعربية"],
  status: { ongoing: ["قيد التنفيذ", "Under construction"], completed: ["منتهي", "Completed"] },
  illustration: ["صورة توضيحية", "Illustration"],
  illustrationNote: [
    "الصور المعنونة «صورة توضيحية» مُولّدة بالذكاء الاصطناعي لتمثيل نوع العمل، وليست صوراً من المشروع نفسه.",
    "Pictures marked “Illustration” are AI-generated to show the type of work. They are not photos of the project itself.",
  ],
  details: ["تفاصيل المشروع", "Project details"],
  allProjects: ["كل المشاريع", "All projects"],
  quote: ["اطلب عرض سعر", "Request a quote"],
  whatsapp: ["واتساب", "WhatsApp"],
  call: ["اتصال", "Call"],
};

/** Arabic needs a different word for 1, 2, 3-10 and 11+. */
export function countProjects(lang, n) {
  if (lang === 1) return `${n} ${n === 1 ? "project" : "projects"}`;
  if (n === 1) return "مشروع واحد";
  if (n === 2) return "مشروعان";
  const lastTwo = n % 100;
  if (lastTwo >= 3 && lastTwo <= 10) return `${n} مشاريع`;
  if (lastTwo >= 11) return `${n} مشروعاً`;
  return `${n} مشروع`;
}

const MONTHS = [
  ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
  ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
];

/** "2026-12-08" -> "8 ديسمبر 2026" / "8 December 2026" */
export function formatDate(lang, iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} ${MONTHS[lang][month - 1]} ${year}`;
}
