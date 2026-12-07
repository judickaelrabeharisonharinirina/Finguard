pipeline {
  agent any

  environment {
    COMPOSE_FILE = "docker-compose.yml"
    DOCKERHUB_USER = "judickael040"
    IMAGE_TAG = "${env.BUILD_NUMBER}"
    // Tous les services applicatifs (12 APIs + frontend)
    SERVICES = "api-prediction api-database api-company api-dashboard api-historique api-entreprise api-login api-profile api-profile-8010 api-register api-forgot api-profile-8090 frontend"
    // Conteneurs applicatifs recréés à chaque deploy
    CONTAINERS = "prediction database company dashboard historique entreprise login profile_api profile_db register forgot profile_service finguard_frontend"
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Tests') {
      steps {
        sh '''
          python3 -m py_compile $(find api -name "*.py")
        '''
      }
    }

    stage('Build') {
      steps {
        sh '''
          docker-compose -f ${COMPOSE_FILE} build
        '''
      }
    }

    stage('Push to Docker Hub') {
      steps {
        withCredentials([usernamePassword(credentialsId: 'dockerhub-credentials-id', usernameVariable: 'DH_USER', passwordVariable: 'DH_PASS')]) {
          sh '''
            echo "$DH_PASS" | docker login -u "$DH_USER" --password-stdin

            for svc in $SERVICES; do
              SHORT_SVC="${svc#api-}"
              LOCAL_IMG=""

              for candidate in \
                "finguard-${svc}:latest" \
                "finguard-${SHORT_SVC}:latest" \
                "finguard_${svc}:latest" \
                "finguard_${SHORT_SVC}:latest"
              do
                if docker image inspect "$candidate" >/dev/null 2>&1; then
                  LOCAL_IMG="$candidate"
                  break
                fi
              done

              if [ -z "$LOCAL_IMG" ]; then
                LOCAL_IMG=$(docker images --format "{{.Repository}}:{{.Tag}}" | grep -E "finguard[-_]${svc}:|finguard[-_]${SHORT_SVC}:" | head -n 1 || true)
              fi

              if [ -z "$LOCAL_IMG" ]; then
                echo "ERROR: Image locale introuvable pour le service $svc"
                docker images
                exit 1
              fi

              REMOTE_REPO="${DH_USER}/finguard-${svc}"
              echo "Tagging $LOCAL_IMG -> ${REMOTE_REPO}:${IMAGE_TAG} et :latest"

              docker tag "$LOCAL_IMG" "${REMOTE_REPO}:${IMAGE_TAG}"
              docker tag "$LOCAL_IMG" "${REMOTE_REPO}:latest"

              docker push "${REMOTE_REPO}:${IMAGE_TAG}"
              docker push "${REMOTE_REPO}:latest"
            done

            docker logout
          '''
        }
      }
    }

    stage('Deploy') {
      steps {
        sh '''
          docker rm -f $CONTAINERS || true
          docker-compose -f ${COMPOSE_FILE} up -d finguard_db

          echo "Attente de PostgreSQL..."
          for i in $(seq 1 30); do
            if docker exec finguard_db pg_isready -U ekynoxs -d finguard_db >/dev/null 2>&1; then
              echo "PostgreSQL est prêt."
              break
            fi
            sleep 2
          done

          TABLE_EXISTS=$(docker exec finguard_db psql -U ekynoxs -d finguard_db -tAc "SELECT to_regclass('public.profile');" || true)
          if [ -z "$TABLE_EXISTS" ]; then
            echo "Base vide détectée : import automatique de finguard_db_backup.sql..."
            docker exec -i finguard_db psql -U ekynoxs -d finguard_db < finguard_db_backup.sql
          else
            echo "Schéma déjà présent (public.profile trouvé) : import ignoré."
          fi

          docker-compose -f ${COMPOSE_FILE} up -d --force-recreate --no-deps $SERVICES
        '''
      }
    }

    stage('Health Check') {
      steps {
        sh '''
          sleep 5
          for port in 8000 8001 8002 8003 8004 8005 8007 8008 8010 8011 8012 8090; do
            echo "Checking API port $port..."
            curl -fsS http://host.docker.internal:${port}/status || curl -fsS http://host.docker.internal:${port}/docs > /dev/null || echo "Warning: API port $port not ready yet"
          done

          echo "Checking Frontend port 3000..."
          curl -fsS http://host.docker.internal:3000 > /dev/null || echo "Warning: Frontend port 3000 not ready yet"
        '''
      }
    }
  }
}