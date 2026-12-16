terraform {
  required_version = ">= 1.13.11, < 1.14.0"
}

variable "environment" {
  type    = string
  default = "staging"

  validation {
    condition     = var.environment == "staging"
    error_message = "This offline module is staging-only."
  }
}

variable "access_enabled" {
  type    = bool
  default = false
}

variable "live_r2_enabled" {
  type    = bool
  default = false
}

variable "apply_enabled" {
  type    = bool
  default = false
}

locals {
  safe_to_apply = var.access_enabled && !var.live_r2_enabled && var.apply_enabled
}

check "cost_boundary" {
  assert {
    condition     = !var.live_r2_enabled
    error_message = "Live R2 is excluded from M1 because overage can be billed."
  }
}

check "remote_activation_gate" {
  assert {
    condition     = !var.apply_enabled
    error_message = "M1 creates an offline plan only; apply requires a later approved milestone."
  }
}

output "environment" {
  value = var.environment
}

output "safe_to_apply" {
  value = local.safe_to_apply
}

