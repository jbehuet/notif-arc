// Génère la valeur de ADMIN_PASSWORD_HASH à partir d'un mot de passe.
// Usage : npm run admin:password   (le mot de passe est saisi sans être affiché)
import { createInterface } from 'node:readline';
import { hashPassword } from '../src/lib/shared/adminAuth.js';

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
// Masque la saisie.
rl._writeToOutput = (s) => {
	if (s.includes('Mot de passe')) process.stdout.write(s);
};

rl.question('Mot de passe admin (12 caractères minimum) : ', (password) => {
	rl.close();
	process.stdout.write('\n');
	if (password.length < 12) {
		console.error('Trop court : 12 caractères minimum.');
		process.exit(1);
	}
	console.log('\nÀ copier dans la variable Netlify ADMIN_PASSWORD_HASH :\n');
	console.log(hashPassword(password));
});
