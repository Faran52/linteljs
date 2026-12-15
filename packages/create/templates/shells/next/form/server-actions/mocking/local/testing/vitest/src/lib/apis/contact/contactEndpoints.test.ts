import { createSubmitContact } from './contactEndpoints';

describe('createSubmitContact', () => {
  it('answers 200 for details the rules accept', async () => {
    const submitContact = createSubmitContact();
    const submittedContact = await submitContact({
      email: 'someone@example.com',
      message: 'Ten characters, at least.',
    });
    const expected = { status: 200 };
    expect(submittedContact).toEqual(expected);
  });

  it('refuses details the rules refuse', async () => {
    const submitContact = createSubmitContact();
    const submittedContactPromise = submitContact({
      email: 'not-an-address',
      message: 'short',
    });
    await expect(submittedContactPromise).rejects.toThrow('Contact details are not valid');
  });
});
