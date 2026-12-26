package utils

import (
	crand "crypto/rand"
	"errors"
	"math/big"
	"regexp"
)

// ValidatePasswordStrength memvalidasi kata sandi baru sesuai standar keamanan siber Diskominfo:
// 1. Minimal 8 karakter
// 2. Kombinasi huruf besar (A-Z) dan huruf kecil (a-z)
// 3. Mengandung minimal 1 angka (0-9)
// 4. Mengandung minimal 1 simbol / karakter khusus (!@#$%^&* dll)
func ValidatePasswordStrength(password string) error {
	if len(password) < 8 {
		return errors.New("Kata sandi baru minimal 8 karakter")
	}

	hasUpper := regexp.MustCompile(`[A-Z]`).MatchString(password)
	hasLower := regexp.MustCompile(`[a-z]`).MatchString(password)
	if !hasUpper || !hasLower {
		return errors.New("Kata sandi baru harus memadukan kombinasi huruf besar dan kecil")
	}

	hasNumber := regexp.MustCompile(`[0-9]`).MatchString(password)
	if !hasNumber {
		return errors.New("Kata sandi baru harus mengandung minimal 1 angka (0-9)")
	}

	hasSpecial := regexp.MustCompile(`[^A-Za-z0-9]`).MatchString(password)
	if !hasSpecial {
		return errors.New("Kata sandi baru harus mengandung minimal 1 simbol khusus (!@#$%^&*)")
	}

	return nil
}

// GenerateStrongRandomPassword menghasilkan kata sandi acak yang aman secara kriptografis
// dan memenuhi seluruh aturan ValidatePasswordStrength.
func GenerateStrongRandomPassword(length int) (string, error) {
	if length < 10 {
		length = 10
	}

	upper := "ABCDEFGHJKLMNPQRSTUVWXYZ"
	lower := "abcdefghijkmnpqrstuvwxyz"
	digits := "23456789"
	symbols := "!@#$%&*"
	all := upper + lower + digits + symbols

	pick := func(charset string) (byte, error) {
		n, err := crand.Int(crand.Reader, big.NewInt(int64(len(charset))))
		if err != nil {
			return 0, err
		}
		return charset[n.Int64()], nil
	}

	buf := make([]byte, length)
	requiredSets := []string{upper, lower, digits, symbols}
	for i, set := range requiredSets {
		ch, err := pick(set)
		if err != nil {
			return "", err
		}
		buf[i] = ch
	}
	for i := len(requiredSets); i < length; i++ {
		ch, err := pick(all)
		if err != nil {
			return "", err
		}
		buf[i] = ch
	}

	// Fisher-Yates shuffle dengan crypto/rand
	for i := length - 1; i > 0; i-- {
		jBig, err := crand.Int(crand.Reader, big.NewInt(int64(i+1)))
		if err != nil {
			return "", err
		}
		j := int(jBig.Int64())
		buf[i], buf[j] = buf[j], buf[i]
	}

	return string(buf), nil
}
