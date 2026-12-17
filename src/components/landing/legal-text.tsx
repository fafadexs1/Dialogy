import { Fragment } from 'react';
import { legal } from '@/content/legal';

export function LegalText({ document }: { document: keyof typeof legal }) {
  const { date, intro, sections } = legal[document];
  return (
    <div className="prose prose-sm max-w-none space-y-6 text-muted-foreground sm:prose-base dark:prose-invert">
      <p>Última atualização: {date}</p>
      <p>{intro}</p>
      {sections.map(({ title, body, items }, index) => (
        <Fragment key={title}>
          <h2 className="mb-4 mt-6 text-xl font-semibold text-foreground">{index + 1}. {title}</h2>
          <p>{body}</p>
          {items && <ul className="list-disc space-y-2 pl-5">{items.map(item => <li key={item}>{item}</li>)}</ul>}
        </Fragment>
      ))}
    </div>
  );
}
