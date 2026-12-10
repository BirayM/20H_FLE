terraform {
  backend "gcs" {
    bucket = "be-agent-terraform-tfstate"
    prefix = "terraform/state"
  }
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 4.85.0"
    }
  }
  required_version = ">= 1.0.0"
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# 1. Activation des API GCP requises
resource "google_project_service" "services" {
  for_each = toset([
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "storage.googleapis.com",
  ])
  project            = var.project_id
  service            = each.key
  disable_on_destroy = false
}

# 2. Registre Docker Artifact Registry
moved {
  from = google_artifact_registry_repository.registry-20H
  to   = google_artifact_registry_repository.registry_20h
}

resource "google_artifact_registry_repository" "registry_20h" {
  location      = var.region
  repository_id = var.repository_id
  description   = "Registre Docker pour les images 20H-FLE"
  format        = "DOCKER"
  depends_on    = [google_project_service.services]
}

# 3. Bucket Cloud Storage pour la persistance SQLite
resource "google_storage_bucket" "sqlite_storage" {
  name                        = "${var.project_id}-sqlite-data"
  location                    = var.region
  force_destroy               = false
  uniform_bucket_level_access = true

  versioning {
    enabled = true
  }

  depends_on = [google_project_service.services]
}

# 4. Workload Identity Federation (GitHub Actions <-> GCP sans clé JSON)
resource "google_iam_workload_identity_pool" "github_pool" {
  workload_identity_pool_id = "github-actions-pool"
  display_name              = "GitHub Actions Pool"
  description               = "Pool d'identite pour workflows GitHub Actions"
  disabled                  = false
  depends_on                = [google_project_service.services]
}

resource "google_iam_workload_identity_pool_provider" "github_provider" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github_pool.workload_identity_pool_id
  workload_identity_pool_provider_id = "github-provider"
  display_name                       = "GitHub OIDC Provider"
  description                        = "Provider OIDC pour actions GitHub"

  attribute_mapping = {
    "google.subject"       = "assertion.sub"
    "attribute.actor"      = "assertion.actor"
    "attribute.repository" = "assertion.repository"
  }

  attribute_condition = "assertion.repository == '${var.github_repository}'"

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

# 5. Comptes de service & Droits IAM
resource "google_service_account" "github_actions_sa" {
  account_id   = "sa-github-actions"
  display_name = "Service Account GitHub Actions CI/CD"
}

resource "google_service_account_iam_member" "workload_identity_user" {
  service_account_id = google_service_account.github_actions_sa.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github_pool.name}/attribute.repository/${var.github_repository}"
}

resource "google_artifact_registry_repository_iam_member" "ar_writer" {
  project    = var.project_id
  location   = google_artifact_registry_repository.registry_20h.location
  repository = google_artifact_registry_repository.registry_20h.name
  role       = "roles/artifactregistry.writer"
  member     = "serviceAccount:${google_service_account.github_actions_sa.email}"
}

resource "google_project_iam_member" "cloud_run_developer" {
  project = var.project_id
  role    = "roles/run.developer"
  member  = "serviceAccount:${google_service_account.github_actions_sa.email}"
}

resource "google_service_account" "cloud_run_sa" {
  account_id   = "sa-cloud-run-20h"
  display_name = "Service Account Runtime Cloud Run 20H-FLE"
}

resource "google_service_account_iam_member" "sa_user" {
  service_account_id = google_service_account.cloud_run_sa.name
  role               = "roles/iam.serviceAccountUser"
  member             = "serviceAccount:${google_service_account.github_actions_sa.email}"
}

resource "google_storage_bucket_iam_member" "storage_admin" {
  bucket = google_storage_bucket.sqlite_storage.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.cloud_run_sa.email}"
}

# 6. Service Cloud Run v2 (max_instances = 1 + montage volume GCS)
resource "google_cloud_run_v2_service" "app" {
  name                = var.cloud_run_service_name
  location            = var.region
  deletion_protection = false

  template {
    service_account = google_service_account.cloud_run_sa.email

    scaling {
      min_instance_count = 0
      max_instance_count = 1
    }

    containers {
      # Image bootstrap publique Google pour l'initialisation du service avant le premier déploiement CI/CD
      image = "us-docker.pkg.dev/cloudrun/container/hello"

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
      }

      ports {
        container_port = 3000
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }
      env {
        name  = "DATABASE_PATH"
        value = "/mnt/data/20h-fle.db"
      }
      env {
        name  = "SESSION_SECRET"
        value = var.session_secret
      }

      volume_mounts {
        name       = "sqlite-volume"
        mount_path = "/mnt/data"
      }
    }

    volumes {
      name = "sqlite-volume"
      gcs {
        bucket    = google_storage_bucket.sqlite_storage.name
        read_only = false
      }
    }
  }

  depends_on = [
    google_project_service.services,
    google_storage_bucket_iam_member.storage_admin
  ]

  lifecycle {
    ignore_changes = [
      template[0].containers[0].image
    ]
  }
}

# 7. Accès public ouvert (roles/run.invoker pour allUsers)
resource "google_cloud_run_v2_service_iam_member" "public_access" {
  project  = var.project_id
  location = google_cloud_run_v2_service.app.location
  name     = google_cloud_run_v2_service.app.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}
