output "workload_identity_provider_name" {
  description = "Nom complet du Workload Identity Provider OIDC pour GitHub Actions"
  value       = google_iam_workload_identity_pool_provider.github_provider.name
}

output "github_actions_sa_email" {
  description = "Adresse e-mail du Service Account utilisé par le pipeline GitHub Actions"
  value       = google_service_account.github_actions_sa.email
}

output "artifact_registry_repository_url" {
  description = "URL du registre Docker Artifact Registry"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${var.repository_id}"
}

output "cloud_run_url" {
  description = "URL publique HTTPS du service Cloud Run 20H-FLE"
  value       = google_cloud_run_v2_service.app.uri
}

output "sqlite_bucket_name" {
  description = "Nom du bucket Cloud Storage dédié à la persistance SQLite"
  value       = google_storage_bucket.sqlite_storage.name
}
