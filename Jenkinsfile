pipeline {
  agent any

  environment {
    COMPOSE_FILE = "docker-compose.yml"
    DOCKERHUB_USER = "judickael040"
    IMAGE_TAG = "${env.BUILD_NUMBER}"
    // Liste complète de tes services
    SERVICES = "api-prediction api-database api-company api-dashboard api-historique api-entreprise api-login api-profile api-profile-8010 api-register api-forgot api-profile-8090 frontend"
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
              LOCAL_IMG="finguard-${svc}:latest"
              REMOTE_REPO="${DH_USER}/finguard-${svc}"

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
          docker-compose -f ${COMPOSE_FILE} up -d --force-recreate
        '''
      }
    }

    stage('Health Check') {
      steps {
        sh '''
          sleep 5
          for port in 8000 8001 8002 8003 8004 8005 8007 8008 8010 8011 8012 8090; do
            echo "Checking port $port..."
            curl -fsS http://host.docker.internal:${port}/status || curl -fsS http://host.docker.internal:${port}/docs > /dev/null || echo "Warning: port $port not ready yet"
          done
        '''
      }
    }
  }
}