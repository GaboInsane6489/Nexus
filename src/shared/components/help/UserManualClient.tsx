'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  ClipboardCheck,
  Compass,
  CreditCard,
  GraduationCap,
  Search,
  Building2,
  SlidersHorizontal,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { AppRole } from '@/modules/iam';
import { EmptyStateSvg, RoleSpotSvg } from '@/shared/components/visuals';

interface HelpQuickLink {
  href: string;
  label: string;
  description: string;
}

interface HelpGuide {
  id: string;
  title: string;
  summary: string;
  steps: string[];
  actionHref?: string;
  actionLabel?: string;
}

interface HelpFaq {
  id: string;
  question: string;
  answer: string;
}

interface RoleManualSection {
  role: AppRole;
  tabLabel: string;
  headline: string;
  intro: string;
  quickLinks: HelpQuickLink[];
  guides: HelpGuide[];
  faqs: HelpFaq[];
}

const ROLE_MANUALS: RoleManualSection[] = [
  {
    role: 'student',
    tabLabel: 'Estudiante',
    headline: 'Cómo cursar, pagar y seguir tus notas',
    intro:
      'Completa tu perfil con tu Cédula de Identidad, revisa el plan de estudios, reporta tu pago y sigue tu progreso hasta obtener tu certificado verificable.',
    quickLinks: [
      {
        href: '/paths',
        label: 'Ver plan de estudios',
        description: 'Consulta materias, requisitos previos y secciones abiertas.',
      },
      {
        href: '/commerce',
        label: 'Ir a inscripciones y pagos',
        description: 'Inscríbete y reporta tu comprobante en Bs. o divisas.',
      },
      {
        href: '/progress',
        label: 'Consultar récord académico',
        description: 'Revisa calificaciones, asistencia y puntos de constancia.',
      },
      {
        href: '/profile',
        label: 'Editar mi perfil y cédula',
        description: 'Mantén tus datos oficiales al día para tus certificados.',
      },
      {
        href: '/verify',
        label: 'Verificar un certificado',
        description: 'Valida cualquier código de certificado emitido.',
      },
    ],
    guides: [
      {
        id: 'student-profile',
        title: 'Prepara tu perfil y Cédula de Identidad',
        summary: 'Tus datos personales aparecen tal cual en tus actas de notas y certificados.',
        steps: [
          'Abre tu perfil y revisa que tu nombre completo coincida con tu documento oficial.',
          'Verifica tu Cédula de Identidad (ejemplo: V-24.518.920 o E-82.104.310).',
          'Selecciona tu zona horaria (Venezuela GMT-4) para ver los horarios de clase en hora local.',
        ],
        actionHref: '/profile',
        actionLabel: 'Revisar mi perfil',
      },
      {
        id: 'student-paths',
        title: 'Elige materias en el plan de estudios',
        summary: 'Comprueba qué cursos están disponibles y cuáles requieren materias previas.',
        steps: [
          'Entra al plan de estudios para ver el pensum completo del programa.',
          'Revisa si la materia tiene requisitos previos: debes aprobarlos antes de cursar el siguiente nivel.',
          'Consulta las secciones abiertas del período actual y su horario antes de inscribirte.',
        ],
        actionHref: '/paths',
        actionLabel: 'Explorar plan de estudios',
      },
      {
        id: 'student-payment',
        title: 'Inscríbete y reporta tu pago paso a paso',
        summary: 'Activa tu matrícula usando los métodos habilitados por tu institución.',
        steps: [
          'Selecciona el curso o programa en la sección de inscripciones y pagos.',
          'Elige el método disponible: Pago Móvil, Transferencia en Bs., Zelle, Binance o Efectivo.',
          'Realiza el pago según las instrucciones mostradas e ingresa el número de referencia, monto y tu Cédula de Identidad.',
          'Tu inscripción quedará activa en cuanto la administración confirme el comprobante.',
        ],
        actionHref: '/commerce',
        actionLabel: 'Ir a inscripciones y pagos',
      },
      {
        id: 'student-grades',
        title: 'Sigue tus evaluaciones, asistencia y constancia',
        summary: 'Consulta cómo va tu promedio y cuánto te falta para aprobar.',
        steps: [
          'En tu récord académico verás tus notas sobre la escala de la institución (por ejemplo, sobre 20 o 100 puntos).',
          'Revisa el peso porcentual de cada evaluación y la nota mínima aprobatoria.',
          'Controla tu porcentaje de asistencia: faltar más de lo permitido puede impedir la aprobación aunque apruebes los exámenes.',
          'Al completar lecciones y mantener tu racha diaria sumas puntos e insignias en tu perfil.',
        ],
        actionHref: '/progress',
        actionLabel: 'Ver récord académico',
      },
      {
        id: 'student-cert',
        title: 'Obtén y valida tu certificado verificable',
        summary: 'Disponible al aprobar notas, asistencia y confirmación de pago.',
        steps: [
          'Asegúrate de alcanzar la nota mínima aprobatoria y el porcentaje mínimo de asistencia del curso.',
          'Verifica que tu inscripción tenga el pago confirmado.',
          'Descarga el certificado desde tu perfil y compártelo con su código único o enlace en el verificador público.',
        ],
        actionHref: '/verify',
        actionLabel: 'Abrir verificador',
      },
    ],
    faqs: [
      {
        id: 'faq-student-prereq',
        question: '¿Por qué no puedo inscribirme en una materia avanzada?',
        answer:
          'Algunas materias del plan de estudios exigen haber aprobado una materia previa. Revisa el pensum para confirmar cuál requisito falta completar.',
      },
      {
        id: 'faq-student-payment',
        question: '¿Cuánto tarda en activarse mi inscripción después de pagar?',
        answer:
          'Al enviar la referencia de Pago Móvil, transferencia, Zelle o Binance, tu orden queda en revisión. Apenas la administración valide el ingreso, tu sección se activa automáticamente.',
      },
    ],
  },
  {
    role: 'guardian',
    tabLabel: 'Representante',
    headline: 'Cómo consultar boletas, asistencias y pagos familiares',
    intro:
      'Acompaña el rendimiento académico de tus representados, revisa su asistencia diaria, reporta pagos de matrícula o mensualidades y valida sus constancias oficiales.',
    quickLinks: [
      {
        href: '/progress',
        label: 'Ver notas y asistencias',
        description: 'Consulta el promedio por lapso y el registro de asistencia.',
      },
      {
        href: '/commerce',
        label: 'Reportar pagos familiares',
        description: 'Registra comprobantes en Pago Móvil, transferencia, Zelle o efectivo.',
      },
      {
        href: '/verify',
        label: 'Validar constancias',
        description: 'Verifica certificados y documentos emitidos por el plantel.',
      },
      {
        href: '/profile',
        label: 'Actualizar datos de contacto',
        description: 'Mantén al día tu cédula y teléfono de representante.',
      },
    ],
    guides: [
      {
        id: 'guardian-students',
        title: 'Consulta las notas y asistencia de tus representados',
        summary: 'Monitorea el avance académico por lapso y las alertas de asistencia.',
        steps: [
          'Ingresa a Mi progreso para revisar las calificaciones cargadas en cada materia y lapso.',
          'Verifica el porcentaje de asistencia y las observaciones registradas por los docentes.',
          'En caso de inasistencia por motivo médico o familiar, entrega el justificativo ante Coordinación.',
        ],
        actionHref: '/progress',
        actionLabel: 'Revisar notas y asistencia',
      },
      {
        id: 'guardian-payments',
        title: 'Reporta inscripciones y mensualidades sin salir de casa',
        summary: 'Envía el comprobante de pago con su referencia y Cédula de Identidad.',
        steps: [
          'Abre Inscripciones para consultar el monto pendiente y las instrucciones de pago del plantel.',
          'Elige Pago Móvil, Transferencia en Bs., Zelle, Binance o Efectivo según tu forma de pago.',
          'Registra el número de referencia y adjunta el soporte para que Tesorería valide la solvencia.',
        ],
        actionHref: '/commerce',
        actionLabel: 'Ir a inscripciones y pagos',
      },
      {
        id: 'guardian-certs',
        title: 'Descarga y verifica constancias oficiales',
        summary: 'Cada documento emitido cuenta con código único de verificación.',
        steps: [
          'Una vez aprobadas las evaluaciones y confirmados los pagos, consulta las constancias disponibles.',
          'Usa el verificador público con el código del documento para validar su autenticidad ante terceros.',
        ],
        actionHref: '/verify',
        actionLabel: 'Abrir verificador',
      },
    ],
    faqs: [
      {
        id: 'faq-guardian-multi',
        question: '¿Puedo representar a más de un estudiante con una sola cuenta?',
        answer:
          'Sí. Coordinación puede vincular a todos tus representados con tu cuenta de Representante para que consultes sus notas, asistencias y pagos desde un mismo acceso.',
      },
      {
        id: 'faq-guardian-payment',
        question: '¿Cómo sé si mi pago ya fue aprobado por el plantel?',
        answer:
          'En la sección de Inscripciones verás el estado de cada comprobante reportado. Al ser validado por Administración, pasará a estado pagado.',
      },
    ],
  },
  {
    role: 'instructor',
    tabLabel: 'Docente',
    headline: 'Cómo gestionar tus secciones, asistencias y notas',
    intro:
      'Configura las evaluaciones de cada sección, pasa lista en cada clase y registra calificaciones con retroalimentación clara para tus estudiantes.',
    quickLinks: [
      {
        href: '/erp',
        label: 'Abrir control de secciones',
        description: 'Configura evaluaciones, registra asistencia y carga notas.',
      },
      {
        href: '/paths',
        label: 'Consultar plan de estudios',
        description: 'Revisa contenidos, módulos y requisitos de tus materias.',
      },
      {
        href: '/profile',
        label: 'Actualizar perfil docente',
        description: 'Verifica tu nombre, cédula y datos de contacto.',
      },
    ],
    guides: [
      {
        id: 'instructor-sections',
        title: 'Ubica tus secciones asignadas',
        summary: 'Accede a los grupos y horarios del período académico en curso.',
        steps: [
          'Ingresa al control de secciones y selecciona el período académico activo.',
          'Elige la sección que tienes asignada para ver la lista de estudiantes inscritos y su estado de asistencia.',
        ],
        actionHref: '/erp',
        actionLabel: 'Ir a mis secciones',
      },
      {
        id: 'instructor-weights',
        title: 'Define las evaluaciones hasta sumar 100%',
        summary: 'El acta de notas solo puede cerrarse cuando la suma de porcentajes es exacta.',
        steps: [
          'Crea los rubros de evaluación de la sección (parciales, talleres, proyectos o exposiciones).',
          'Asigna un porcentaje a cada evaluación y confirma que el total sume exactamente 100%.',
          'Explica a tus estudiantes desde el primer día cuánto vale cada evaluación y la escala vigente (20 o 100 puntos).',
        ],
        actionHref: '/erp',
        actionLabel: 'Configurar evaluaciones',
      },
      {
        id: 'instructor-attendance',
        title: 'Registra la asistencia en cada sesión',
        summary: 'La asistencia oportuna activa alertas tempranas si un estudiante acumula faltas.',
        steps: [
          'Abre la sesión correspondiente dentro de tu sección.',
          'Marca a cada estudiante como presente, ausente o con retardo; los cambios se guardan al instante.',
          'Si un estudiante entrega justificativo médico o laboral, notifícalo a Coordinación para su registro formal.',
        ],
        actionHref: '/erp',
        actionLabel: 'Pasar asistencia',
      },
      {
        id: 'instructor-grading',
        title: 'Carga calificaciones y retroalimentación',
        summary: 'Registra las notas antes de la fecha de cierre del período.',
        steps: [
          'Selecciona la evaluación que deseas calificar dentro de tu sección.',
          'Ingresa la nota de cada estudiante en la escala configurada por la institución y añade observaciones breves.',
          'Verifica que no queden estudiantes sin calificación antes de solicitar el cierre del acta a Coordinación.',
        ],
        actionHref: '/erp',
        actionLabel: 'Cargar notas',
      },
    ],
    faqs: [
      {
        id: 'faq-instructor-sum',
        question: '¿Qué pasa si mis evaluaciones suman 95% o 105%?',
        answer:
          'El sistema te mostrará la diferencia restante y no permitirá cerrar el acta de notas hasta que ajustes los porcentajes para sumar exactamente 100%.',
      },
      {
        id: 'faq-instructor-closed',
        question: '¿Puedo modificar una nota después de cerrar el acta?',
        answer:
          'No directamente. Una vez cerrada el acta, las notas quedan protegidas; debes solicitar a Coordinación una rectificación de nota justificada.',
      },
    ],
  },
  {
    role: 'coordinator',
    tabLabel: 'Coordinación',
    headline: 'Cómo abrir períodos, asignar docentes y cerrar actas',
    intro:
      'Organiza la oferta académica, supervisa la asistencia de cada sección, aprueba justificaciones y resguarda el cierre oficial de actas.',
    quickLinks: [
      {
        href: '/erp',
        label: 'Gestionar secciones y actas',
        description: 'Crea secciones, justifica faltas y cierra actas oficiales.',
      },
      {
        href: '/paths',
        label: 'Organizar plan de estudios',
        description: 'Define programas, materias y requisitos previos.',
      },
      {
        href: '/commerce',
        label: 'Revisar inscripciones',
        description: 'Consulta cupos ocupados y estados de matrícula.',
      },
      {
        href: '/verify',
        label: 'Verificar certificados',
        description: 'Comprueba la validez de documentos emitidos.',
      },
    ],
    guides: [
      {
        id: 'coord-paths',
        title: 'Estructura programas y requisitos previos',
        summary: 'Asegura que el pensum respete el orden académico de las materias.',
        steps: [
          'Abre el plan de estudios para revisar o crear programas formativos.',
          'Relaciona cada materia con sus materias previas obligatorias para evitar inscripciones sin base previa.',
        ],
        actionHref: '/paths',
        actionLabel: 'Abrir plan de estudios',
      },
      {
        id: 'coord-cohorts',
        title: 'Abre secciones y asigna docentes',
        summary: 'Prepara los grupos disponibles para el período académico.',
        steps: [
          'En el control de secciones, selecciona el período académico y crea una nueva sección (ejemplo: Sección A · Período 2026-I).',
          'Define el cupo máximo de estudiantes, el horario y asigna al docente titular.',
          'Verifica que los cupos y docentes estén listos antes de habilitar la inscripción.',
        ],
        actionHref: '/erp',
        actionLabel: 'Crear sección',
      },
      {
        id: 'coord-attendance',
        title: 'Justifica inasistencias y atiende alertas',
        summary: 'Acompaña a los estudiantes con riesgo académico a tiempo.',
        steps: [
          'Revisa los avisos de estudiantes que superan el límite de inasistencias en una sección.',
          'Cuando el estudiante consigne respaldo válido, cambia la falta a inasistencia justificada dejando constancia del motivo.',
        ],
        actionHref: '/erp',
        actionLabel: 'Revisar asistencias',
      },
      {
        id: 'coord-closure',
        title: 'Cierra actas de notas y procesa rectificaciones',
        summary: 'Protege los resultados definitivos al finalizar el período.',
        steps: [
          'Confirma que las evaluaciones de la sección sumen 100% y que todas las notas estén cargadas.',
          'Ejecuta el cierre del acta de notas; a partir de ese momento las calificaciones quedan bloqueadas.',
          'Si surge una corrección formal posterior, registra una rectificación de nota con el motivo documentado.',
        ],
        actionHref: '/erp',
        actionLabel: 'Cerrar actas',
      },
    ],
    faqs: [
      {
        id: 'faq-coord-rectification',
        question: '¿Cuándo se usa una rectificación de nota?',
        answer:
          'Solo después de haber cerrado el acta oficial de una sección, cuando exista un error comprobado de transcripción o revisión aprobada. Toda rectificación queda registrada en historial.',
      },
      {
        id: 'faq-coord-close',
        question: '¿Qué requisitos pide el sistema para cerrar un acta?',
        answer:
          'La suma de los porcentajes de evaluación debe ser exactamente 100% y las calificaciones finales deben estar completas.',
      },
    ],
  },
  {
    role: 'super_admin',
    tabLabel: 'Administrador',
    headline: 'Cómo configurar la institución y validar pagos',
    intro:
      'Personaliza el nombre, logotipo y colores de tu institución, define la escala de calificaciones, activa los métodos de pago locales y supervisa las inscripciones.',
    quickLinks: [
      {
        href: '/settings',
        label: 'Configurar institución',
        description: 'Edita marca, colores, escala de notas y métodos de pago.',
      },
      {
        href: '/commerce',
        label: 'Supervisar pagos e inscripciones',
        description: 'Valida comprobantes y autoriza matrículas o becas.',
      },
      {
        href: '/erp',
        label: 'Auditar secciones y actas',
        description: 'Revisa el avance de períodos y cierres académicos.',
      },
      {
        href: '/verify',
        label: 'Verificar certificados',
        description: 'Valida códigos públicos de certificación.',
      },
    ],
    guides: [
      {
        id: 'admin-branding',
        title: 'Personaliza identidad visual y marca blanca',
        summary: 'Adapta la plataforma con el nombre, logotipo y paleta de tu academia o universidad.',
        steps: [
          'Abre Configuración de la institución y define el nombre oficial, lema y prefijo para los códigos de certificado.',
          'Carga el logotipo institucional y elige un estilo visual o colores personalizados con buen contraste de lectura.',
          'Guarda los cambios para aplicarlos automáticamente en el portal y en los certificados.',
        ],
        actionHref: '/settings',
        actionLabel: 'Ir a configuración',
      },
      {
        id: 'admin-grading-payments',
        title: 'Configura escala de notas y métodos de pago en Venezuela',
        summary: 'Define las reglas académicas y financieras que verán docentes y estudiantes.',
        steps: [
          'En Configuración de la institución, selecciona si se evalúa en escala de 20 o 100 puntos y fija la nota mínima aprobatoria.',
          'Activa únicamente los métodos de pago que recibe tu sede: Pago Móvil, Transferencia en Bs., Zelle, Binance o Efectivo.',
          'Redacta instrucciones claras para el estudiante (datos bancarios, teléfono, C.I. o RIF y solicitud de número de referencia).',
        ],
        actionHref: '/settings',
        actionLabel: 'Configurar pagos y escala',
      },
      {
        id: 'admin-commerce',
        title: 'Verifica comprobantes y activa inscripciones',
        summary: 'Ninguna matrícula pasa a activa sin pago confirmado o beca autorizada.',
        steps: [
          'Ingresa a Inscripciones y pagos para consultar los comprobantes reportados por los estudiantes.',
          'Contrasta el número de referencia, monto y Cédula de Identidad con tu estado de cuenta.',
          'Confirma el pago para activar el acceso del estudiante al curso, o registra una asignación por beca con su respaldo.',
        ],
        actionHref: '/commerce',
        actionLabel: 'Revisar pagos',
      },
      {
        id: 'admin-audit',
        title: 'Supervisa actas y certificados emitidos',
        summary: 'Mantén trazabilidad completa de aprobaciones y documentos oficiales.',
        steps: [
          'Consulta el estado de cierre de actas y cualquier rectificación registrada en el control de secciones.',
          'Usa el verificador público para confirmar que los certificados emitidos muestren la información correcta del estudiante y curso.',
        ],
        actionHref: '/verify',
        actionLabel: 'Verificar certificados',
      },
    ],
    faqs: [
      {
        id: 'faq-admin-methods',
        question: '¿Cómo oculto un método de pago que no usamos en la sede?',
        answer:
          'Desmarca ese método en Configuración de la institución y guarda los cambios. De inmediato dejará de aparecer en las pantallas de inscripción de los estudiantes.',
      },
      {
        id: 'faq-admin-scale',
        question: '¿Puedo cambiar entre escala de 20 puntos y 100 puntos?',
        answer:
          'Sí, en Configuración de la institución puedes elegir 20 o 100 puntos y ajustar la nota mínima aprobatoria según el reglamento de tu academia.',
      },
    ],
  },
];

const ROLE_ICON_MAP: Record<AppRole, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  student: GraduationCap,
  guardian: Users,
  instructor: BookOpenCheck,
  coordinator: ClipboardCheck,
  super_admin: Building2,
};

const QUICK_LINK_ICON_MAP: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  '/paths': Compass,
  '/commerce': CreditCard,
  '/erp': ClipboardCheck,
  '/progress': CheckCircle2,
  '/profile': UserCheck,
  '/verify': Award,
  '/settings': SlidersHorizontal,
};

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

interface UserManualClientProps {
  initialRole?: AppRole;
}

export function UserManualClient({ initialRole = 'student' }: UserManualClientProps) {
  const [activeRole, setActiveRole] = useState<AppRole>(initialRole);
  const [searchQuery, setSearchQuery] = useState('');
  const [openGuideIds, setOpenGuideIds] = useState<Record<string, boolean>>({
    'student-profile': true,
    'guardian-students': true,
    'instructor-sections': true,
    'coord-paths': true,
    'admin-branding': true,
  });

  const normalizedQuery = useMemo(() => normalizeText(searchQuery), [searchQuery]);
  const isSearching = normalizedQuery.length > 0;

  const activeSection = useMemo(
    () => ROLE_MANUALS.find((section) => section.role === activeRole) ?? ROLE_MANUALS[0],
    [activeRole]
  );

  const filteredGuides = useMemo(() => {
    if (!isSearching) {
      return activeSection.guides;
    }
    return activeSection.guides.filter((guide) => {
      const haystack = normalizeText(
        `${guide.title} ${guide.summary} ${guide.steps.join(' ')}`
      );
      return haystack.includes(normalizedQuery);
    });
  }, [activeSection.guides, isSearching, normalizedQuery]);

  const filteredFaqs = useMemo(() => {
    if (!isSearching) {
      return activeSection.faqs;
    }
    return activeSection.faqs.filter((faq) => {
      const haystack = normalizeText(`${faq.question} ${faq.answer}`);
      return haystack.includes(normalizedQuery);
    });
  }, [activeSection.faqs, isSearching, normalizedQuery]);

  const otherRoleMatches = useMemo(() => {
    if (!isSearching) {
      return [];
    }
    return ROLE_MANUALS.filter((section) => section.role !== activeRole)
      .map((section) => {
        const guideHits = section.guides.filter((guide) =>
          normalizeText(`${guide.title} ${guide.summary} ${guide.steps.join(' ')}`).includes(
            normalizedQuery
          )
        ).length;
        const faqHits = section.faqs.filter((faq) =>
          normalizeText(`${faq.question} ${faq.answer}`).includes(normalizedQuery)
        ).length;
        return {
          role: section.role,
          tabLabel: section.tabLabel,
          totalHits: guideHits + faqHits,
        };
      })
      .filter((item) => item.totalHits > 0);
  }, [activeRole, isSearching, normalizedQuery]);

  const toggleGuide = (guideId: string) => {
    setOpenGuideIds((prev) => ({
      ...prev,
      [guideId]: !prev[guideId],
    }));
  };

  const totalCurrentMatches = filteredGuides.length + filteredFaqs.length;

  return (
    <div className="space-y-3.5 pb-4">
      {/* Encabezado y buscador */}
      <header className="space-y-3">
        <div className="space-y-1 max-w-prose">
          <h1 className="font-serif text-lg sm:text-xl text-[var(--nexus-ink)] tracking-tight">
            Centro de ayuda y manual de usuario
          </h1>
          <p className="text-xs text-[var(--nexus-ink)]/70 leading-relaxed">
            Consulta las guías paso a paso según tu rol dentro de la plataforma o busca un tema puntual.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
          <div className="relative flex-1 max-w-xl">
            <Search
              className="w-4 h-4 text-[var(--nexus-ink)]/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Busca un tema (ej. Pago Móvil, cédula, acta, certificado)"
              aria-label="Buscar en el manual de usuario"
              className="w-full h-10 bg-[var(--nexus-surface)]/90 text-xs text-[var(--nexus-ink)] placeholder:text-[var(--nexus-ink)]/50 pl-9 pr-9 rounded-xl border border-[var(--nexus-ink)]/15 focus:outline-none focus:border-[var(--nexus-ink)] transition-colors"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-[var(--nexus-ink)]/60 hover:text-[var(--nexus-ink)] hover:bg-[var(--nexus-ink)]/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            )}
          </div>
        </div>

        {/* Selector de roles */}
        <div
          role="tablist"
          aria-label="Manuales por rol"
          className="flex flex-wrap gap-1.5"
        >
          {ROLE_MANUALS.map((section) => {
            const Icon = ROLE_ICON_MAP[section.role];
            const isSelected = section.role === activeRole;
            return (
              <button
                key={section.role}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveRole(section.role)}
                className={`min-h-9 px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isSelected
                    ? 'nav-active-obsidian text-[var(--nexus-surface)]'
                    : 'btn-glass text-[var(--nexus-ink)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                <span>{section.tabLabel}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Resumen del rol activo */}
      <section className="card-glass rounded-2xl p-3.5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <RoleSpotSvg role={activeRole} className="w-14 h-14 shrink-0" />
          <div className="space-y-1 max-w-prose">
            <h2 className="font-serif text-base sm:text-lg text-[var(--nexus-ink)] tracking-tight">
              {activeSection.headline}
            </h2>
            <p className="text-xs text-[var(--nexus-ink)]/70 leading-relaxed">{activeSection.intro}</p>
          </div>
        </div>

        {/* Accesos directos del rol */}
        {!isSearching && (
          <div className="space-y-2 pt-0.5">
            <h3 className="text-xs font-semibold text-[var(--nexus-ink)]/70">
              Accesos directos para {activeSection.tabLabel}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {activeSection.quickLinks.map((item) => {
                const LinkIcon = QUICK_LINK_ICON_MAP[item.href] ?? ArrowRight;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="min-h-10 p-2.5 rounded-xl bg-[var(--nexus-surface)]/90 text-[var(--nexus-ink)] hover:bg-[var(--nexus-surface)] border border-[var(--nexus-ink)]/10 hover:border-[var(--nexus-ink)]/25 flex items-start justify-between gap-2 transition-all group"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <LinkIcon
                        className="w-3.5 h-3.5 text-[var(--nexus-accent)] shrink-0 mt-0.5"
                        strokeWidth={1.75}
                      />
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-xs font-semibold text-[var(--nexus-ink)] block">
                          {item.label}
                        </span>
                        <span className="text-[11px] text-[var(--nexus-ink)]/70 block leading-snug">
                          {item.description}
                        </span>
                      </div>
                    </div>
                    <ArrowRight
                      className="w-3.5 h-3.5 text-[var(--nexus-ink)]/45 group-hover:text-[var(--nexus-ink)] shrink-0 mt-0.5 transition-colors"
                      strokeWidth={1.75}
                    />
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Resultados vacíos en búsqueda */}
      {isSearching && totalCurrentMatches === 0 && (
        <div className="card-glass rounded-2xl p-6 text-center space-y-4">
          <EmptyStateSvg variant="search" className="w-20 h-20 mx-auto mb-3" />
          <div className="space-y-1 max-w-prose mx-auto">
            <h3 className="text-sm font-semibold text-[var(--nexus-ink)]">
              No hay coincidencias para &ldquo;{searchQuery}&rdquo; en {activeSection.tabLabel}
            </h3>
            <p className="text-xs text-[var(--nexus-ink)]/70">
              Prueba con otra palabra clave o cambia de rol para revisar otras guías disponibles.
            </p>
          </div>

          {otherRoleMatches.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs text-[var(--nexus-ink)]/70">Coincidencias en otros roles:</span>
              {otherRoleMatches.map((match) => (
                <button
                  key={match.role}
                  type="button"
                  onClick={() => setActiveRole(match.role)}
                  className="min-h-11 px-3.5 py-2 rounded-full btn-glass text-xs font-semibold cursor-pointer"
                >
                  {match.tabLabel} ({match.totalHits})
                </button>
              ))}
            </div>
          )}

          <div>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="min-h-11 px-5 py-2.5 rounded-full btn-obsidian text-xs font-semibold cursor-pointer"
            >
              Limpiar búsqueda
            </button>
          </div>
        </div>
      )}

      {/* Guías paso a paso */}
      {filteredGuides.length > 0 && (
        <section className="space-y-3" aria-label="Guías paso a paso">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-[var(--nexus-ink)]">
              Guías paso a paso · {activeSection.tabLabel}
            </h2>
            {isSearching && otherRoleMatches.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {otherRoleMatches.map((match) => (
                  <button
                    key={match.role}
                    type="button"
                    onClick={() => setActiveRole(match.role)}
                    className="min-h-11 px-3 py-1.5 rounded-full btn-glass text-xs font-medium cursor-pointer"
                  >
                    También en {match.tabLabel} ({match.totalHits})
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            {filteredGuides.map((guide, index) => {
              const isOpen = isSearching || Boolean(openGuideIds[guide.id]);
              return (
                <article
                  key={guide.id}
                  className="card-glass rounded-2xl overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleGuide(guide.id)}
                    className="w-full min-h-10 px-3.5 py-2.5 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-[var(--nexus-ink)]/[0.04] transition-colors"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-[var(--nexus-ink)] text-[var(--nexus-surface)] text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                        {index + 1}
                      </span>
                      <div className="space-y-0.5 min-w-0">
                        <h3 className="text-xs sm:text-sm font-semibold text-[var(--nexus-ink)] leading-snug">
                          {guide.title}
                        </h3>
                        <p className="text-[11px] text-[var(--nexus-ink)]/70 leading-snug">
                          {guide.summary}
                        </p>
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-[var(--nexus-ink)]/60 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[var(--nexus-ink)]' : ''
                      }`}
                      strokeWidth={1.75}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-[var(--nexus-ink)]/10 space-y-2.5">
                      <ol className="space-y-1.5 max-w-prose pl-1">
                        {guide.steps.map((step, stepIndex) => (
                          <li
                            key={`${guide.id}-step-${stepIndex}`}
                            className="flex items-start gap-2 text-xs text-[var(--nexus-ink)]/85 leading-relaxed"
                          >
                            <span className="text-[11px] font-mono font-semibold text-[var(--nexus-accent)] mt-0.5 shrink-0">
                              {index + 1}.{stepIndex + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>

                      {guide.actionHref && guide.actionLabel && (
                        <div className="pt-0.5">
                          <Link
                            href={guide.actionHref}
                            className="inline-flex min-h-9 px-3.5 py-1.5 rounded-full btn-obsidian text-xs font-semibold items-center gap-1.5"
                          >
                            <span>{guide.actionLabel}</span>
                            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </Link>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Preguntas frecuentes */}
      {filteredFaqs.length > 0 && (
        <section className="space-y-2.5" aria-label="Preguntas frecuentes">
          <div className="flex items-center gap-2">
            <CircleHelp className="w-4 h-4 text-[var(--nexus-accent)]" strokeWidth={1.75} />
            <h2 className="text-sm font-semibold text-[var(--nexus-ink)]">
              Preguntas frecuentes · {activeSection.tabLabel}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filteredFaqs.map((faq) => (
              <div
                key={faq.id}
                className="card-glass rounded-2xl p-3.5 space-y-1.5"
              >
                <h3 className="text-xs sm:text-sm font-semibold text-[var(--nexus-ink)] leading-snug">
                  {faq.question}
                </h3>
                <p className="text-xs text-[var(--nexus-ink)]/70 leading-relaxed max-w-prose">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
