import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { CampaignEditor } from '../index';

it('carries the preview format into a test and shows the selected variant of the current draft', async () => {
  const onTest = vi.fn(async () => true);
  render(
    <CampaignEditor
      template={{
        id: 'invite',
        name: 'Invitation',
        campaign: 'Spring',
        revision: 1,
        next: 1,
        live: null,
        versions: [],
        draft: {
          subject: 'Invitation',
          blocks: [{ id: 'title', kind: 'heading', value: '<p>Welcome {{firstName}}</p>' }],
          plain: 'Text for {{studentName}}',
          sms: 'SMS for {{firstName}}',
        },
      }}
      contacts={[{
        id: 'example',
        name: 'Maya Chen',
        role: 'Example',
        student: 'Lee',
        variables: [
          { key: 'firstName', label: 'First name', sample: 'Maya' },
          { key: 'studentName', label: 'Student', sample: 'Lee' },
        ],
      }]}
      saving="Editing"
      host={{ email: 'host@example.test' }}
      usages={[]}
      canPublish={false}
      onChange={vi.fn()}
      onExit={vi.fn()}
      onCommit={vi.fn()}
      onTest={onTest}
    />,
  );

  fireEvent.click(screen.getByTitle('Preview'));
  const preview = within(screen.getByRole('dialog', { name: 'Recipient preview' }));
  fireEvent.click(preview.getByRole('button', { name: 'Plain text' }));
  fireEvent.click(preview.getByRole('button', { name: 'Send test' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Send a test' }));
  expect(dialog.getByText(/Text for Lee/)).toBeTruthy();
  expect(dialog.getByRole('button', { name: 'Send plain text test' })).toBeTruthy();
  fireEvent.click(dialog.getByRole('button', { name: 'Email' }));
  expect(dialog.queryByText(/Text for Lee/)).toBeNull();
  expect(dialog.getByText('Welcome Maya').closest('.heading')).toBeTruthy();
  fireEvent.click(dialog.getByRole('button', { name: 'Send email test' }));
  expect(onTest).toHaveBeenCalledWith('Email', 'example');
  await screen.findByRole('dialog', { name: 'Test submitted' });
});
