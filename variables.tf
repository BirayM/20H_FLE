variable "project_id" {
  description = "Identifiant du projet Google Cloud Platform"
  type        = string
  default     = "be-ai-agent-705f"
}

variable "region" {
  description = "Région GCP de déploiement (ex: europe-west1)"
  type        = string
  default     = "europe-west1"
}

variable "repository_id" {
  description = "Nom du registre Artifact Registry pour les images Docker"
  type        = string
  default     = "fle-20h-registry"
}

variable "github_repository" {
  description = "Chemin du dépôt GitHub autorisé (format: org/repo)"
  type        = string
  default     = "BirayM/20H_FLE"
}

variable "cloud_run_service_name" {
  description = "Nom du service Cloud Run"
  type        = string
  default     = "fle-20h-app"
}

variable "session_secret" {
  description = "Clé secrète de signature des sessions de production (FR-017)"
  type        = string
  sensitive   = true
  default     = "production_session_secret_change_me_with_random_key_min32chars"
}
