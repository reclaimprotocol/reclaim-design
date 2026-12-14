// Server component: importing these must not touch the DOM.
import {ReclaimPeriodPicker} from '@reclaimprotocol/design/elements';
import {iconParts, iconSvg} from '@reclaimprotocol/design/icons';

export default function Page() {
  const {viewBox, body, attributes} = iconParts('check');
  return (
    <main className="rc-page">
      <article className="rc-prose">
        <h1>Next.js and Reclaim</h1>
        <p>{typeof ReclaimPeriodPicker}</p>
      </article>
      <button className="rc-button" data-variant="primary" type="button">
        <svg
          {...attributes}
          viewBox={viewBox}
          dangerouslySetInnerHTML={{__html: body}}
        />
        Continue
      </button>
      <span
        dangerouslySetInnerHTML={{__html: iconSvg('copy', {label: 'Copy'})}}
      />
    </main>
  );
}
