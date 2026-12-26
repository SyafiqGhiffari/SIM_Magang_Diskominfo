package utils

import "testing"

func TestGenerateStrongRandomPassword(t *testing.T) {
	seen := make(map[string]bool)
	for i := 0; i < 50; i++ {
		pw, err := GenerateStrongRandomPassword(12)
		if err != nil {
			t.Fatalf("GenerateStrongRandomPassword failed: %v", err)
		}
		if len(pw) != 12 {
			t.Fatalf("expected length 12, got %d (%q)", len(pw), pw)
		}
		if err := ValidatePasswordStrength(pw); err != nil {
			t.Fatalf("generated password %q failed ValidatePasswordStrength: %v", pw, err)
		}
		seen[pw] = true
	}
	if len(seen) < 45 {
		t.Fatalf("expected high uniqueness across generated passwords, got %d unique out of 50", len(seen))
	}
}
