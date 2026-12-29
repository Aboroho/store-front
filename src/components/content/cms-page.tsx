import Link from 'next/link';
import { Mail, Phone } from 'lucide-react';
import { sanitizeRichHtml } from '@/lib/seo/sanitize-html';
import { JsonLdScript } from '@/components/seo/json-ld';
import { breadcrumbJsonLd, webPageJsonLd } from '@/lib/seo/jsonld';
import { DELIVERY_ESTIMATES, POLICY_SUMMARY } from '@/config/commercial';
import type { CmsPageView } from '@/features/content/types';
import type { SiteIdentity } from '@/lib/site';

/**
 * Shared CMS renderer for policy and brand pages. Content comes from BMS and is
 * sanitised before rendering; nothing is hard-coded except contact details that BMS
 * itself supplies.
 */
export function CmsPage({
  page,
  path,
  eyebrow = 'Tasnim',
  title,
  site,
  showContact = false,
}: {
  page: CmsPageView | null;
  path: string;
  eyebrow?: string;
  title: string;
  site: SiteIdentity;
  showContact?: boolean;
}) {
  const html = page?.contentHtml ? sanitizeRichHtml(page.contentHtml) : '';
  const contactEmail = site.contactEmail;
  const contactPhone = site.contactPhone;

  return (
    <article className="container-page pt-8 pb-16 md:pt-12">
      <div className="mx-auto max-w-2xl">
        <header className="mb-6 border-b border-line pb-5">
          <p className="eyebrow mb-1.5">{eyebrow}</p>
          <h1 className="font-display text-[2rem] leading-tight text-ink md:text-[2.5rem]">
            {page?.title ?? title}
          </h1>
          {page?.seoDescription ? (
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-soft">{page.seoDescription}</p>
          ) : null}
          {page?.updatedAt ? (
            <p className="mt-3 text-[0.75rem] text-ink-soft">
              Last updated{' '}
              {new Date(page.updatedAt).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          ) : null}
        </header>

        {html ? (
          <div
            className="prose-tasnim text-[0.9375rem] leading-relaxed text-ink-soft [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-xl [&_h2]:text-ink [&_h3]:mt-6 [&_h3]:text-base [&_h3]:font-medium [&_h3]:text-ink [&_li]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-4 [&_strong]:text-ink [&_ul]:list-disc [&_ul]:pl-5"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <div className="rounded-[4px] border border-dashed border-line-strong p-6">
            <p className="text-[0.9375rem] text-ink">This page is being updated.</p>
            <p className="mt-1 text-[0.875rem] leading-relaxed text-ink-soft">
              For an immediate answer, message our team at{' '}
              {contactEmail ? (
                <a href={`mailto:${contactEmail}`} className="text-primary hover:underline">
                  {contactEmail}
                </a>
              ) : (
                'our team'
              )}
              {contactPhone ? (
                <>
                  {' '}
                  or call{' '}
                  <a href={`tel:${contactPhone}`} className="text-primary hover:underline">
                    {contactPhone}
                  </a>
                </>
              ) : null}
              .
            </p>
          </div>
        )}

        {showContact ? (
          <section aria-labelledby="contact-details" className="mt-10 rounded-[4px] border border-line bg-surface p-5">
            <h2 id="contact-details" className="font-display text-xl text-ink">
              Reach us directly
            </h2>
            <dl className="mt-3 space-y-2.5 text-[0.9375rem]">
              {contactPhone ? (
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <dt className="sr-only">Phone</dt>
                    <dd>
                      <a href={`tel:${contactPhone}`} className="text-ink hover:text-primary">
                        {contactPhone}
                      </a>
                    </dd>
                  </div>
                </div>
              ) : null}
              {contactEmail ? (
                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <dt className="sr-only">Email</dt>
                    <dd>
                      <a href={`mailto:${contactEmail}`} className="text-ink hover:text-primary">
                        {contactEmail}
                      </a>
                    </dd>
                  </div>
                </div>
              ) : null}
            </dl>

            <div className="mt-5 border-t border-line pt-4 text-[0.875rem] leading-relaxed text-ink-soft">
              <p>
                Delivery: {DELIVERY_ESTIMATES.insideDhaka.charge} inside Dhaka (
                {DELIVERY_ESTIMATES.insideDhaka.timing.toLowerCase()}),{' '}
                {DELIVERY_ESTIMATES.outsideDhaka.charge} elsewhere (
                {DELIVERY_ESTIMATES.outsideDhaka.timing.toLowerCase()}).
              </p>
              <p className="mt-1.5">{POLICY_SUMMARY.returns}</p>
              <p className="mt-1.5">{POLICY_SUMMARY.cod}</p>
            </div>

            <p className="mt-4 text-[0.8125rem] text-ink-soft">
              Looking for an order?{' '}
              <Link href="/track-order" className="text-primary underline-offset-4 hover:underline">
                Track it with your order code
              </Link>
              .
            </p>
          </section>
        ) : null}
      </div>

      <JsonLdScript
        data={[
          webPageJsonLd({
            name: page?.title ?? title,
            path,
            description: page?.seoDescription,
          }),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: page?.title ?? title, path },
          ]),
        ]}
      />
    </article>
  );
}
