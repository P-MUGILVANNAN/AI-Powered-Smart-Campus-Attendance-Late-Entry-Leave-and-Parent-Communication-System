interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  description?: string;
  align?: 'center' | 'left';
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'center',
}: SectionHeadingProps) {
  const isCentered = align === 'center';

  return (
    <div className={isCentered ? 'text-center max-w-2xl mx-auto' : 'max-w-2xl'}>
      <span className="inline-block text-xs font-bold uppercase tracking-[0.14em] text-[#2563EB]">
        {eyebrow}
      </span>
      <h2 className="mt-2.5 text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0F172A]">
        {title}
      </h2>
      {description && (
        <p className="mt-3 text-sm sm:text-base text-[#64748B] leading-relaxed">
          {description}
        </p>
      )}
    </div>
  );
}
