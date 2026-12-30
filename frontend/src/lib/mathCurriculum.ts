// Grade 5 maths, second term: the units and lessons of the textbook, in book order, for the Reels maths playlists (ReelsPage,
// components/MathPlaylistBrowser). Units 7-9 come from the owner's lesson list (math-5-s2-lessons.xlsx), units 10-15 from the
// question bank (backend/question-bank/math-5-2.md, the same book's part B). A video's lesson comes from the server's matcher
// (backend lib/questionBank.ts curriculumPlace: its term and lesson code). Check: frontend/scripts/math-curriculum-check.ts.

export type CurriculumLesson = { code: string; titleAr: string; titleEn: string };
export type CurriculumUnit = { number: number; titleAr: string; titleEn: string; lessons: CurriculumLesson[] };

const unit = (number: number, titleAr: string, titleEn: string, lessons: [string, string][]): CurriculumUnit => ({
  number,
  titleAr,
  titleEn,
  lessons: lessons.map(([titleAr, titleEn], i) => ({ code: `${number}-${i + 1}`, titleAr, titleEn })),
});

export const MATH5_TERM2: CurriculumUnit[] = [
  unit(7, 'استعمال الكسور المتكافئة لجمع وطرح الكسور الاعتيادية', 'Use equivalent fractions to add and subtract fractions', [
    ['تقدير نواتج جمع وطرح الكسور الاعتيادية', 'Estimate sums and differences of fractions'],
    ['إيجاد المقامات المشتركة', 'Find common denominators'],
    ['جمع الكسور الاعتيادية ذات المقامات المختلفة', 'Add fractions with unlike denominators'],
    ['طرح الكسور الاعتيادية ذات المقامات المختلفة', 'Subtract fractions with unlike denominators'],
    ['جمع وطرح الكسور الاعتيادية', 'Add and subtract fractions'],
    ['تقدير نواتج جمع وطرح الأعداد الكسرية', 'Estimate sums and differences of mixed numbers'],
    ['استعمال النماذج لجمع الأعداد الكسرية', 'Use models to add mixed numbers'],
    ['جمع الأعداد الكسرية', 'Add mixed numbers'],
    ['استعمال النماذج لطرح الأعداد الكسرية', 'Use models to subtract mixed numbers'],
    ['طرح الأعداد الكسرية', 'Subtract mixed numbers'],
    ['جمع وطرح الأعداد الكسرية', 'Add and subtract mixed numbers'],
    ['النمذجة في الرياضيات', 'Model with math'],
  ]),
  unit(8, 'تطبيق مفهوم الضرب على ضرب الكسور', 'Apply multiplication to multiply fractions', [
    ['استعمال النماذج لضرب عدد كلي في كسر اعتيادي', 'Use models to multiply a whole number by a fraction'],
    ['استعمال النماذج لضرب كسر اعتيادي في عدد كلي', 'Use models to multiply a fraction by a whole number'],
    ['ضرب الكسور الاعتيادية في الأعداد الكلية', 'Multiply fractions and whole numbers'],
    ['استعمال النماذج لضرب كسرين اعتياديين', 'Use models to multiply two fractions'],
    ['ضرب كسرين اعتياديين', 'Multiply two fractions'],
    ['مساحة المستطيل', 'Area of a rectangle'],
    ['ضرب الأعداد الكسرية', 'Multiply mixed numbers'],
    ['فهم المسألة والمثابرة في حلها', 'Make sense of problems and persevere'],
  ]),
  unit(9, 'تطبيق مفهوم القسمة على قسمة الكسور', 'Apply division to divide fractions', [
    ['الكسور والقسمة', 'Fractions and division'],
    ['نواتج القسمة في صورة كسور وأعداد كسرية', 'Fractions and mixed numbers as quotients'],
    ['قسمة أعداد كلية على كسور الوحدة', 'Divide whole numbers by unit fractions'],
    ['قسمة كسور وحدة على أعداد كلية عدا الصفر', 'Divide unit fractions by non-zero whole numbers'],
    ['التبرير باستعمال تكرار العمليات', 'Use repeated reasoning'],
  ]),
  unit(10, 'استيعاب مفهوم الحجم', 'Understand volume', [
    ['نمذجة الحجم', 'Model volume'],
    ['استكشاف صيغة للحجم', 'Develop a volume formula'],
    ['أحجام أشباه المكعب', 'Volume of rectangular prisms'],
    ['تجميع أحجام أشباه المكعب', 'Combine volumes of prisms'],
    ['حل مسائل لفظية باستعمال الحجم', 'Solve word problems using volume'],
    ['استعمال الأدوات المناسبة', 'Use appropriate tools'],
  ]),
  unit(11, 'تحويل القياسات', 'Convert measurements', [
    ['التحويل بين وحدات الطول المترية', 'Convert metric units of length'],
    ['التحويل بين وحدات السعة المترية', 'Convert metric units of capacity'],
    ['التحويل بين وحدات الكتلة', 'Convert units of mass'],
    ['حل مسائل لفظية باستعمال تحويل وحدات القياس', 'Solve word problems using measurement conversions'],
    ['الدقة', 'Precision'],
  ]),
  unit(12, 'الجبر: كتابة وتفسير المقادير العددية', 'Algebra: write and interpret numerical expressions', [
    ['ترتيب العمليات', 'Order of operations'],
    ['إيجاد قيمة المقادير العددية', 'Evaluate expressions'],
    ['كتابة المقادير العددية', 'Write numerical expressions'],
    ['التبرير المنطقي', 'Reasoning'],
  ]),
  unit(13, 'تمثيل النقاط بيانيًا على المستوى الإحداثي', 'Graph points on the coordinate plane', [
    ['النظام الإحداثي', 'The coordinate system'],
    ['تمثيل البيانات بيانيًا باستعمال الأزواج المرتبة', 'Graph data using ordered pairs'],
    ['حل المسائل باستعمال الأزواج المرتبة', 'Solve problems using ordered pairs'],
    ['التبرير المنطقي', 'Reasoning'],
  ]),
  unit(14, 'في الجبر: تحليل الأنماط والعلاقات', 'Algebra: analyse patterns and relationships', [
    ['الأنماط العددية', 'Numerical patterns'],
    ['المزيد من الأنماط العددية', 'More numerical patterns'],
    ['تحليل العلاقات وتمثيلها بيانيًا', 'Analyse and graph relationships'],
    ['فهم المسألة والمثابرة في حلها', 'Make sense of problems and persevere'],
  ]),
  unit(15, 'القياس الهندسي: تصنيف الأشكال الثنائية الأبعاد', 'Geometry: classify two-dimensional shapes', [
    ['المستقيمات', 'Lines'],
    ['تصنيف المثلثات', 'Classify triangles'],
    ['تصنيف الأشكال الرباعية', 'Classify quadrilaterals'],
    ['متابعة تصنيف الأشكال الرباعية', 'More on classifying quadrilaterals'],
    ['محور التناظر', 'Line of symmetry'],
    ['رسم الأشكال باستعمال محور التناظر', 'Draw shapes with a line of symmetry'],
    ['بناء الحجج الرياضية', 'Construct arguments'],
  ]),
];

export type Placed = { grade?: number | null; place?: { term?: number; code?: string | null } | null };
export type UnitGroup<T> = { unit: CurriculumUnit; lessons: { lesson: CurriculumLesson; videos: T[] }[]; ready: number };

/** Grade 5 videos matched to a second-term lesson go under it; other grade 5 maths videos are first term; other grades are kept apart. */
export function groupMathVideos<T extends Placed>(videos: T[]): { units: UnitGroup<T>[]; firstTerm: T[]; otherGrades: T[] } {
  const byCode = new Map<string, T[]>();
  const firstTerm: T[] = [];
  const otherGrades: T[] = [];
  const known = new Set(MATH5_TERM2.flatMap((u) => u.lessons.map((l) => l.code)));
  for (const v of videos) {
    if (v.grade !== 5) otherGrades.push(v);
    else if (v.place?.term === 2 && v.place.code && known.has(v.place.code)) byCode.set(v.place.code, [...(byCode.get(v.place.code) ?? []), v]);
    else firstTerm.push(v);
  }
  const units = MATH5_TERM2.map((unit) => {
    const lessons = unit.lessons.map((lesson) => ({ lesson, videos: byCode.get(lesson.code) ?? [] }));
    return { unit, lessons, ready: lessons.filter((l) => l.videos.length > 0).length };
  });
  return { units, firstTerm, otherGrades };
}
