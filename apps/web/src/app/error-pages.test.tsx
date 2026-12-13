import type { ReactElement, ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getMessages } from '@/i18n';
import GlobalError from './global-error';
import NotFound from './not-found';

interface WrapperElementProps {
  children: ReactElement<WrapperElementProps> | ReactNode;
}

describe('Localized error pages', () => {
  const messages = getMessages('ar');

  it('renders localized Arabic 404 copy and a link back to home', () => {
    render(<NotFound />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      messages.errors.notFound.title,
    );
    expect(
      screen.getByText(messages.errors.notFound.description),
    ).toBeInTheDocument();
    expect(screen.getByText(messages.errors.notFound.code)).toBeInTheDocument();

    const homeLink = screen.getByRole('link', {
      name: messages.errors.notFound.backHomeCta,
    });
    expect(homeLink).toHaveAttribute('href', '/');
  });

  it('renders GlobalError with lang="ar", dir="rtl", and localized Arabic error copy', () => {
    const html = renderToStaticMarkup(
      <GlobalError error={new Error('Boom')} reset={() => undefined} />,
    );

    expect(html).toContain('<html lang="ar" dir="rtl">');
    expect(html).toContain(messages.errors.globalError.title);
    expect(html).toContain(messages.errors.globalError.description);
    expect(html).toContain(messages.errors.globalError.retryCta);
    expect(html).not.toContain('Boom');
  });

  it('invokes reset() when the retry button is clicked in GlobalError', () => {
    const reset = vi.fn();
    const htmlElement = GlobalError({
      error: new Error('Boom'),
      reset,
    }) as ReactElement<WrapperElementProps>;
    const bodyElement = htmlElement.props
      .children as ReactElement<WrapperElementProps>;
    render(bodyElement.props.children as ReactElement);

    const retryButton = screen.getByRole('button', {
      name: messages.errors.globalError.retryCta,
    });
    fireEvent.click(retryButton);

    expect(reset).toHaveBeenCalledTimes(1);
  });
});
