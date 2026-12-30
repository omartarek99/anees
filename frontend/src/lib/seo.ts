import type { Lang } from './i18n';
import type { LOCALIZED_PATHS } from './locale';

// The title and search snippet of each public page, per language: written into the pre-rendered HTML at build time
// (scripts/prerender.mjs) and set again by the app when someone moves between pages (App.tsx PageMeta). Keep the facts
// here in line with the pages themselves.
type Meta = { title: string; description: string };

export const PAGE_SEO: Record<Lang, Record<(typeof LOCALIZED_PATHS)[number], Meta>> = {
  ar: {
    '/': {
      title: 'أنيس | دروس فيديو واختبارات لطلاب قطر',
      description: 'دروس فيديو قصيرة من معلمين حقيقيين، واختبار بعد كل درس، وخريطة مغامرات عبر قطر. بالعربية والإنجليزية، للطلاب والمعلمين.',
    },
    '/login': { title: 'تسجيل الدخول | أنيس', description: 'سجّل الدخول إلى أنيس لمتابعة دروسك واختباراتك ومكافآتك.' },
    '/signup': { title: 'إنشاء حساب | أنيس', description: 'أنشئ حسابك في أنيس كطالب أو معلّم. حساب الطالب يبدأ بعد موافقة ولي أمره.' },
    '/privacy': { title: 'سياسة الخصوصية | أنيس', description: 'ما المعلومات التي يجمعها أنيس ولماذا، وكيف يطلب ولي الأمر حذف حساب طفله.' },
    '/terms': { title: 'الشروط والأحكام | أنيس', description: 'شروط استخدام منصة أنيس التعليمية للطلاب والمعلمين وأولياء الأمور.' },
    '/cookies': { title: 'سياسة ملفات تعريف الارتباط | أنيس', description: 'ملفات تعريف الارتباط والتخزين في المتصفح التي يستخدمها أنيس، ولماذا.' },
  },
  en: {
    '/': {
      title: 'Anees: Video Lessons and Quizzes for Students in Qatar',
      description:
        'Short video lessons from real teachers, a quiz after each one, and an adventure map across Qatar. In Arabic and English, for students and teachers.',
    },
    '/login': { title: 'Log in | Anees', description: 'Log in to Anees to continue your lessons, quizzes and rewards.' },
    '/signup': { title: 'Sign up | Anees', description: "Create your Anees account as a student or a teacher. A student's account starts once a parent agrees." },
    '/privacy': { title: 'Privacy Policy | Anees', description: "What information Anees collects and why, and how a parent can have their child's account deleted." },
    '/terms': { title: 'Terms and Conditions | Anees', description: 'The terms for using the Anees learning platform, for students, teachers and parents.' },
    '/cookies': { title: 'Cookie Policy | Anees', description: 'The cookies and browser storage Anees uses, and why.' },
  },
};
