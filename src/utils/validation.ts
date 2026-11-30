// Checks used by the sign-in screens. Keeping them here means every
// screen applies exactly the same rules.

// A simple format check: something@something.something
export function isValidEmail(email: string) {
  return /^\S+@\S+\.\S+$/.test(email.trim());
}

// Returns an error message, or '' when the password is good enough
export function getPasswordError(password: string) {
  if (password.length < 8) {
    return 'Use at least 8 characters';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Include at least one letter and one number';
  }
  return '';
}
